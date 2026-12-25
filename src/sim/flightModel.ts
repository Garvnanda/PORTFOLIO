import { windAt } from './conditions';
import type { Flight } from './state';
import { groundHeight } from './site';

/**
 * Seven constants. This is the entire flight model — there is no physics engine
 * and there will not be one.
 *
 * **Rotary.** The five keys are unchanged; what they mean is not:
 *
 * | Key | Fixed-wing (was) | Rotary (is) |
 * |---|---|---|
 * | W / S | Pitch, which drove climb | Cyclic fore/aft — nose down accelerates |
 * | A / D | Roll, which drove the turn | Cyclic lateral — bank, which turns *or* slides |
 * | Shift / Ctrl | Throttle, which drove speed | Collective — climb and descend directly |
 *
 * Three differences carry the whole feel, and all three are consequences of the
 * aircraft rather than of the maths:
 *
 * 1. **Speed is a result, not a lever.** Nose-down commands acceleration and
 *    drag takes it back off, so releasing the cyclic brings the aircraft to a
 *    hover. There is no MIN_SPEED. A helicopter can stop, which is the entire
 *    point of landing on a 7m circle.
 * 2. **Vertical speed is decoupled from attitude.** The collective drives it
 *    directly instead of pitch driving it through airspeed. This is what makes
 *    a pad landing possible at all — on the old model, arresting a descent
 *    meant raising the nose, which also killed the speed holding you up.
 * 3. **A and D always turn it.** At speed that is a banked turn; in a hover it is the
 *    pedals, nearly flat. It used to slide sideways there instead, as the real thing does,
 *    and nobody who tried it could tell why the same key did two things. What the slide was
 *    for, stepping onto the middle of a pad, is in `assist.ts` now.
 *
 * Mutated live by the leva panel in dev, which is why it is a plain object and
 * not a frozen const.
 */
export const TUNING = {
  CYCLIC_RATE: 1.1, // rad/s — how fast attitude moves at full cyclic
  BANK_RATE: 1.6, // rad/s
  TURN_GAIN: 1.35, // rad/s of heading per rad of bank, once moving
  MAX_SPEED: 40, // m/s — full nose-down settles here (78kt)
  DRAG_K: 0.7, // 1/s — how quickly speed follows the cyclic
  COLLECTIVE_K: 8, // m/s of vertical speed at full collective
  COLLECTIVE_LAG: 3.0, // 1/s — rotor inertia, the beat before it climbs
};

/**
 * Attitude limits. Not tunable: a helicopter that pitches like a fighter stops
 * reading as one. Both are smaller than the fixed-wing's were.
 */
export const MAX_CYCLIC = 0.3; // rad, ~17° nose down at full forward cyclic
export const MAX_BANK = 0.45; // rad, ~26°

/**
 * Backwards flight, in m/s. Real and useful for repositioning over a pad, and
 * deliberately slow — a helicopter flying tail-first has no fin authority and
 * should feel like it.
 */
export const BACK_SPEED = 8; // m/s

/**
 * Limits on what the cyclic can ask for. Without them the whole of the push comes in the first
 * half second, and full speed to a hover throws whoever is watching at the windscreen.
 */
const PUSH = 11; // m/s^2, getting going
const COAST = 9; // m/s^2, with the stick let go
const FLARE = 16; // m/s^2, with it held back

/** The speed above which a turn is all bank. Below it the pedals do more and more of it. */
const TURN_SPEED = 12; // m/s
/** What A and D do on the spot, and the share of a full bank that goes with it. */
const HOVER_TURN = 0.95; // rad/s
const HOVER_BANK = 0.16;

/**
 * Near the ground the air under the rotor has nowhere to go, and holds the aircraft up. So no
 * descent is a crash, and the last few metres are slow enough to put it down in the middle.
 */
const CUSHION = 1.3; // m/s of sink at the surface
const CUSHION_K = 0.42; // m/s more for every metre above it

/** What a pedal held right down does, moving or not. */
const PEDAL_RATE = 0.7; // rad/s

/** A drop of more than this is an edge, and not a slope to be followed down. */
const EDGE = 3; // m

/** Skids do not roll. Contact scrubs speed off far harder than wheels would. */
const SKID_K = 2.5; // 1/s

/**
 * Frame-rate independent easing. `k` is a rate in 1/s: the value closes
 * (1 - 1/e) ≈ 63% of the remaining gap every 1/k seconds, regardless of dt.
 * Using this instead of `cur += (target - cur) * 0.1` is most of why the sim
 * feels identical on a 144Hz monitor and a 50fps laptop.
 */
export const damp = (cur: number, target: number, k: number, dt: number): number =>
  cur + (target - cur) * (1 - Math.exp(-k * dt));

export const clamp = (v: number, lo: number, hi: number): number =>
  v < lo ? lo : v > hi ? hi : v;

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** How much of a turn is bank rather than pedals. 0 in a hover, 1 above TURN_SPEED. */
export function turnAuthority(speed: number): number {
  return clamp(Math.abs(speed) / TURN_SPEED, 0, 1);
}

/**
 * Horizontal speed over the *ground*, wind included. Airspeed is what the
 * controls command; this is what the skids feel, so it is what gets graded.
 */
export function groundDrift(f: Flight): number {
  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  const wind = f.onGround ? 0 : windAt(f.pos.y);
  const vx = sin * f.speed - cos * f.latSpeed + wind;
  const vz = cos * f.speed + sin * f.latSpeed;
  return Math.sqrt(vx * vx + vz * vz);
}

/**
 * Advances the aircraft by exactly one fixed step. Called only from the 60Hz
 * accumulator in loop.ts — nothing else steps time.
 */
export function stepFlight(f: Flight, dt: number): void {
  // Snapshot first, so the renderer can interpolate between this step and the
  // next one. Copying six numbers beats allocating a state object per step.
  f.prevPos.x = f.pos.x;
  f.prevPos.y = f.pos.y;
  f.prevPos.z = f.pos.z;
  f.prevPitch = f.pitch;
  f.prevRoll = f.roll;
  f.prevHeading = f.heading;

  const T = TUNING;

  if (f.onGround) {
    // Collective up lifts off again. A helicopter is never committed to the
    // ground the way an airliner on its rollout is, and trying to take off
    // again is the first thing anyone does after landing.
    if (f.inThrottle <= 0) {
      settle(f, dt);
      return;
    }
    f.onGround = false;
  }

  // 1. Attitude follows the cyclic, damped — it never snaps. The damping rate
  //    is derived from the constant so CYCLIC_RATE keeps meaning "rad/s at full
  //    input": closing MAX_CYCLIC at rate k starts out at k * MAX_CYCLIC rad/s.
  //    `inPitch` is -1 for W, and W is stick-forward: nose down, pitch negative.
  f.pitch = damp(f.pitch, f.inPitch * MAX_CYCLIC, T.CYCLIC_RATE / MAX_CYCLIC, dt);
  const turning = turnAuthority(f.speed);
  const bank = MAX_BANK * (HOVER_BANK + (1 - HOVER_BANK) * turning);
  f.roll = damp(f.roll, f.inRoll * bank, T.BANK_RATE / MAX_BANK, dt);

  // 2. Nose attitude commands a speed; drag decides how fast it gets there.
  //    Written as a damp rather than as an acceleration minus a drag term
  //    because the two are the same equation, and this form cannot silently
  //    disagree with MAX_SPEED the way a separate ACCEL_GAIN constant can.
  //    Release the cyclic and the target is zero: the aircraft comes to a
  //    hover on its own. That single line is most of what "flies like a
  //    helicopter" means here.
  const commanded = clamp(-f.pitch / MAX_CYCLIC, -1, 1);
  const speedTarget = commanded >= 0 ? commanded * T.MAX_SPEED : commanded * BACK_SPEED;
  //    Held back against the way it is going, it flares, which stops it twice as fast.
  const flaring = f.inPitch > 0 && f.speed > 1;
  const change = damp(f.speed, speedTarget, T.DRAG_K * (flaring ? 1.8 : 1), dt) - f.speed;
  f.speed += clamp(change, -(flaring ? FLARE : COAST) * dt, PUSH * dt);

  // 3. The bank says how much of a turn is wanted, at any speed.
  //    Subtracted, not added: positive roll is right side down, and a right
  //    turn moves toward -X (see pad.ts).
  const steer = clamp(f.roll / bank, -1, 1);
  f.heading -= (steer * (HOVER_TURN * (1 - turning) + MAX_BANK * T.TURN_GAIN * turning) + f.inYaw * PEDAL_RATE) * dt;
  f.latSpeed = damp(f.latSpeed, 0, T.DRAG_K, dt);

  // 4. Collective straight to vertical speed, with rotor inertia in front of
  //    it. The lag is what lets a keyboard fly this at all: input is only ever
  //    -1, 0 or 1, so a short tap is the only way to ask for a gentle descent,
  //    and the lag is what turns a tap into one.
  f.collective = damp(f.collective, f.inThrottle, T.COLLECTIVE_LAG, dt);
  const above = Math.max(f.pos.y - groundHeight(f.pos.x, f.pos.z), 0);
  f.vs = Math.max(f.collective * T.COLLECTIVE_K, -(CUSHION + CUSHION_K * above));

  // 5. Integrate. Forward is (sin h, cos h); the pilot's right is perpendicular
  //    to it, at (-cos h, sin h).
  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  f.pos.x += (sin * f.speed - cos * f.latSpeed + windAt(f.pos.y)) * dt;
  f.pos.z += (cos * f.speed + sin * f.latSpeed) * dt;
  f.pos.y += f.vs * dt;
}

/**
 * Skids down: bleed everything off, level the attitude, stay on the surface.
 *
 * The surface is asked for at every step: the aircraft may be on a raised deck, or beside it,
 * or have slid off the edge of a roof, which puts it back in the air.
 */
function settle(f: Flight, dt: number): void {
  f.pitch = damp(f.pitch, 0, 3, dt);
  f.roll = damp(f.roll, 0, 4, dt);
  f.vs = 0;
  f.collective = damp(f.collective, 0, 2, dt);
  f.speed = damp(f.speed, 0, SKID_K, dt);
  f.latSpeed = damp(f.latSpeed, 0, SKID_K, dt);

  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  f.pos.x += (sin * f.speed - cos * f.latSpeed) * dt;
  f.pos.z += (cos * f.speed + sin * f.latSpeed) * dt;
  const surface = groundHeight(f.pos.x, f.pos.z);
  if (f.pos.y - surface > EDGE) f.onGround = false;
  else f.pos.y = surface;
}
