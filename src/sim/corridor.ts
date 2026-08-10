import { clamp, damp } from './flightModel';
import { APPROACH_LENGTH, GLIDESLOPE, type Runway } from './runway';
import type { Flight } from './state';

/**
 * The invisible approach cone.
 *
 * The player has full control and cannot crash, so something has to keep them
 * pointed at the runway without ever feeling like it took the controls away.
 * The trick is that the correction scales with how far *outside* the cone you
 * are: inside it the force is exactly zero and the player feels nothing at all.
 * It only bites when they are about to lose the runway entirely.
 *
 * The cone narrows as you close: 800m of lateral slack at 6km out, 40m at the
 * threshold. Early mistakes are free, late ones are quietly tidied up.
 */

/** Lateral half-width of the cone. */
const LATERAL_AT_THRESHOLD = 40; // m
const LATERAL_AT_RANGE = 800; // m

/**
 * Vertical slack above the glideslope. Generous: being high is recoverable by
 * simply pointing the nose down, and it never puts terrain in the way.
 */
const VERTICAL_AT_THRESHOLD = 30; // m
const VERTICAL_AT_RANGE = 400; // m

/**
 * Slack *below* the glideslope has to be tighter, and proportional to how high
 * the slope actually is.
 *
 * A symmetric cone — which is what TECHNICAL.md specifies — cannot catch an
 * undershoot at all: the slack (30-430m) is wider than the glideslope's own
 * height (0-314m) at every distance, so "too low" is unreachable and the
 * aircraft is free to fly into the ground short of the runway. That is the most
 * common way a beginner loses a runway, so it is the one the cone most needs to
 * catch.
 */
const BELOW_FRACTION = 0.45;
const BELOW_FLOOR = 12; // m

/** How hard the cone pushes at its hardest. Low enough to stay imperceptible. */
const LATERAL_AUTHORITY = 0.25;
const VERTICAL_AUTHORITY = 0.3;

/** The pitch the cone asks for when you are badly off the glideslope. */
const RECOVERY_PITCH = 0.12; // rad

/** Ideal height above the runway at a given distance out, on a 3° slope. */
export function idealAltitude(rw: Runway, dist: number): number {
  return rw.elevation + Math.max(dist, 0) * Math.tan(GLIDESLOPE);
}

/**
 * Runs inside the fixed step, after stepFlight. Also writes the deviation
 * figures the guidance meshes read — computing them here means the renderer
 * never has to, and never allocates doing it.
 */
export function correct(f: Flight, rw: Runway, dt: number): void {
  const dist = rw.z - f.pos.z;
  f.distToThreshold = dist;
  f.latError = f.pos.x - rw.x;

  if (dist <= 0 || f.onGround) {
    // Over the runway: the cone's job is done, and nudging the aircraft while
    // the wheels are down would be felt immediately.
    f.gsError = f.pos.y - rw.elevation;
    f.corridorDev = 0;
    return;
  }

  const t = clamp(dist / APPROACH_LENGTH, 0, 1);
  const allowedLateral = LATERAL_AT_THRESHOLD + t * LATERAL_AT_RANGE;

  const ideal = idealAltitude(rw, dist);
  const dx = f.latError;
  const dy = f.pos.y - ideal;
  f.gsError = dy;

  const above = VERTICAL_AT_THRESHOLD + t * VERTICAL_AT_RANGE;
  const below = Math.min(above, (ideal - rw.elevation) * BELOW_FRACTION + BELOW_FLOOR);
  const allowedVertical = dy > 0 ? above : below;

  // Worst of the two axes, normalised. 0 is centred, 1 is at the edge — this is
  // what turns the chevrons from green to amber.
  f.corridorDev = Math.max(Math.abs(dx) / allowedLateral, Math.abs(dy) / allowedVertical);

  if (Math.abs(dx) > allowedLateral) {
    const push = Math.min((Math.abs(dx) - allowedLateral) / allowedLateral, 1) * LATERAL_AUTHORITY;
    // Point back at the threshold. atan2(-dx, dist) because a positive heading
    // walks toward +X — see the axis convention in runway.ts.
    f.heading = damp(f.heading, Math.atan2(-dx, dist), push, dt);
  }

  if (Math.abs(dy) > allowedVertical) {
    const push =
      Math.min((Math.abs(dy) - allowedVertical) / allowedVertical, 1) * VERTICAL_AUTHORITY;
    f.pitch = damp(f.pitch, dy > 0 ? -RECOVERY_PITCH : RECOVERY_PITCH, push, dt);
  }
}
