import type { Flight } from './state';
import { RUNWAY } from './runway';

/**
 * Seven constants. This is the entire flight model — there is no physics engine
 * and there will not be one. Tuning these by feel is the work of Phase 1; the
 * maths below is not the interesting part.
 *
 * Mutated live by the leva panel in dev, which is why it is a plain object and
 * not a frozen const.
 */
export const TUNING = {
  PITCH_RATE: 0.7, // rad/s — how fast attitude moves at full input
  ROLL_RATE: 1.4, // rad/s
  TURN_GAIN: 0.6, // rad/s of heading per rad of bank
  MAX_SPEED: 90, // m/s
  MIN_SPEED: 55, // m/s
  CLIMB_GAIN: 55, // m/s of vertical speed per rad of pitch, at full speed
  THROTTLE_K: 0.8, // 1/s — engine inertia
};

/** Attitude limits. Not tunable: past these the grey box stops reading as an aircraft. */
export const MAX_PITCH = 0.35; // rad, ~20°
export const MAX_ROLL = 0.6; // rad, ~34°

/** How hard the wheels scrub off speed after touchdown. */
const BRAKE_K = 0.35; // 1/s

/** Throttle lever travel — 2.5s lock to lock, slow enough to feel mechanical. */
const THROTTLE_TRAVEL = 0.4; // 1/s

/** Gear travel rate. Hydraulics are slow and the sound of them is the point. */
const GEAR_K = 1.2; // 1/s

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
  // next one. Copying six numbers beats allocating a state object per step.
  f.prevPos.x = f.pos.x;
  f.prevPos.y = f.pos.y;
  f.prevPos.z = f.pos.z;
  f.prevPitch = f.pitch;
  f.prevRoll = f.roll;
  f.prevHeading = f.heading;

  // Gear travel. Nothing reads this yet — Phase 3 binds a model to it, Phase 6
  // hangs the thunk off it. Roughly 4s lock to lock, like real hydraulics.
  f.gearPos = damp(f.gearPos, f.gearDown ? 1 : 0, GEAR_K, dt);

  const T = TUNING;

  if (f.onGround) {
    rollout(f, dt);
    return;
  }

  // 1. Attitude follows input, damped — it never snaps. The damping rate is
  //    derived from the constant so PITCH_RATE keeps meaning "rad/s at full
  //    input": closing MAX_PITCH at rate k starts out at k * MAX_PITCH rad/s.
  f.pitch = damp(f.pitch, f.inPitch * MAX_PITCH, T.PITCH_RATE / MAX_PITCH, dt);
  f.roll = damp(f.roll, f.inRoll * MAX_ROLL, T.ROLL_RATE / MAX_ROLL, dt);

  // 2. Bank drives the turn. This is the line that makes it feel like flying
  //    rather than like steering. Subtracted, not added: positive roll is right
  //    wing down, and a right turn moves toward -X (see runway.ts).
  f.heading -= f.roll * T.TURN_GAIN * dt;

  // 3. Throttle to speed, damped for engine inertia.
  f.throttle = clamp(f.throttle + f.inThrottle * THROTTLE_TRAVEL * dt, 0, 1);
  const speedTarget = T.MIN_SPEED + f.throttle * (T.MAX_SPEED - T.MIN_SPEED);
  f.speed = damp(f.speed, speedTarget, T.THROTTLE_K, dt);

  // 4. Vertical speed from pitch, scaled by energy — a slow aircraft with the
  //    nose up climbs badly, which is the one bit of real aerodynamics here.
  const ratio = clamp((f.speed - T.MIN_SPEED) / (T.MAX_SPEED - T.MIN_SPEED), 0, 1);
  f.vs = f.pitch * T.CLIMB_GAIN * (0.4 + 0.6 * ratio);

  // 5. Integrate.
  f.pos.x += Math.sin(f.heading) * f.speed * dt;
  f.pos.z += Math.cos(f.heading) * f.speed * dt;
  f.pos.y += f.vs * dt;
}

/** Wheels down: bleed speed, level the attitude, stay pinned to the surface. */
function rollout(f: Flight, dt: number): void {
  f.pitch = damp(f.pitch, 0, 3, dt);
  f.roll = damp(f.roll, 0, 4, dt);
  f.vs = 0;
  f.speed = damp(f.speed, 0, BRAKE_K, dt);
  f.pos.x += Math.sin(f.heading) * f.speed * dt;
  f.pos.z += Math.cos(f.heading) * f.speed * dt;
  f.pos.y = RUNWAY.elevation;
}
