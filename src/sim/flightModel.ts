import type { Flight } from './state';
import { groundHeight, PAD } from './pad';

/**
 * Seven constants. This is the entire flight model — there is no physics engine
 * and there will not be one.
 *
 * **Arcade, not cyclic.** Owner's call, 2026-08-17, replacing the cyclic and
 * collective the rotary rewrite shipped with one day earlier. That model was
 * mechanically a helicopter — release the stick and it hovers, the collective
 * is its own axis — but banking to turn and pitching to change speed still
 * *read* as an airplane, because both are indirect: the player commands an
 * attitude and waits for the aircraft to catch up. This model drops attitude
 * entirely and commands velocity straight from the keys:
 *
 * | Key | Drives |
 * |---|---|
 * | Shift / Ctrl | Speed — past cruise, or down toward a stop |
 * | Up / Down | Vertical speed, directly |
 * | Left / Right | Sideways speed, directly — never a turn |
 *
 * The aircraft never rotates. `heading` is carried on `Flight` and still read
 * by the renderer, but nothing in this file ever changes it — the whole
 * "rotating like an airplane" complaint was people banking to steer, and there
 * is no bank any more to do it with.
 *
 * Mutated live by the leva panel in dev, which is why it is a plain object and
 * not a frozen const.
 */
export const TUNING = {
  /** m/s, the speed with neither Shift nor Ctrl held. Matches the entry speed. */
  CRUISE_SPEED: 40,
  /** m/s, full Shift. */
  MAX_SPEED: 55,
  /** 1/s — how quickly speed follows Shift/Ctrl. */
  SPEED_RATE: 0.6,
  /** m/s, vertical speed at full Up or Down. */
  VS_MAX: 5,
  /** 1/s — how quickly vertical speed follows Up/Down. */
  VS_RATE: 2.0,
  /** m/s, sideways speed at full Left or Right. */
  LAT_MAX: 8,
  /** 1/s — how quickly sideways speed follows Left/Right. */
  LAT_RATE: 2.0,
};

/** Skids do not roll. Contact scrubs speed off far harder than wheels would. */
const SKID_K = 2.5; // 1/s

/**
 * Rotor spin, not a player setting — the aircraft's own character. Spin-up is
 * fast because the player is already moving the moment they take off again;
 * spin-down is slow on purpose, so the blades visibly wind down after landing
 * rather than snapping to a stop.
 */
const ROTOR_SPINUP_RATE = 3; // 1/s, ~0.3s to full speed
const ROTOR_SPINDOWN_RATE = 0.3; // 1/s, ~3-4s to a stop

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

/**
 * Advances the aircraft by exactly one fixed step. Called only from the 60Hz
 * accumulator in loop.ts — nothing else steps time.
 */
export function stepFlight(f: Flight, dt: number): void {
  // Snapshot first, so the renderer can interpolate between this step and the
  // next one.
  f.prevPos.x = f.pos.x;
  f.prevPos.y = f.pos.y;
  f.prevPos.z = f.pos.z;
  f.prevHeading = f.heading;

  // Runs whichever branch follows: spins up while flying, winds down once
  // parked. Ground contact is the only thing that changes the target, so this
  // sits above the branch rather than inside either half of it.
  f.rotorSpeed = damp(
    f.rotorSpeed,
    f.onGround ? 0 : 1,
    f.onGround ? ROTOR_SPINDOWN_RATE : ROTOR_SPINUP_RATE,
    dt,
  );

  const T = TUNING;

  if (f.onGround) {
    // Up lifts off again — trying to take off after landing is the first
    // thing anyone does, and a helicopter is never committed to the ground
    // the way an airliner on its rollout is.
    if (f.inAltitude <= 0) {
      settle(f, dt);
      return;
    }
    f.onGround = false;
  }

  // Speed: cruise by default, Shift adds toward MAX_SPEED, Ctrl subtracts
  // toward a stop. Never negative — this model has no reverse.
  const speedTarget =
    f.inSpeed >= 0
      ? T.CRUISE_SPEED + f.inSpeed * (T.MAX_SPEED - T.CRUISE_SPEED)
      : T.CRUISE_SPEED * (1 + f.inSpeed);
  f.speed = damp(f.speed, speedTarget, T.SPEED_RATE, dt);

  f.vs = damp(f.vs, f.inAltitude * T.VS_MAX, T.VS_RATE, dt);
  f.latSpeed = damp(f.latSpeed, f.inLateral * T.LAT_MAX, T.LAT_RATE, dt);

  // Integrate. Heading never changes, so forward and sideways are fixed
  // directions in world space — this is a straight translation, not a turn.
  // The pilot's right is -X; see the axis convention in pad.ts.
  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  f.pos.x += (sin * f.speed - cos * f.latSpeed) * dt;
  f.pos.z += (cos * f.speed + sin * f.latSpeed) * dt;
  f.pos.y += f.vs * dt;
}

/** Skids down: bleed everything off and stay on the surface underneath. */
function settle(f: Flight, dt: number): void {
  f.vs = 0;
  f.speed = damp(f.speed, 0, SKID_K, dt);
  f.latSpeed = damp(f.latSpeed, 0, SKID_K, dt);

  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  f.pos.x += (sin * f.speed - cos * f.latSpeed) * dt;
  f.pos.z += (cos * f.speed + sin * f.latSpeed) * dt;
  f.pos.y = groundHeight(PAD, f.pos.x, f.pos.z);
}
