import { clamp, damp, turnAuthority } from './flightModel';
import { APPROACH_LENGTH, idealAltitude, type Pad } from './pad';
import type { Flight } from './state';

/**
 * The invisible approach funnel.
 *
 * The player has full control and cannot crash, so something has to keep them
 * pointed at the pad without ever feeling like it took the controls away. The
 * trick is unchanged from the runway version it replaces: the correction scales
 * with how far *outside* the funnel you are, so inside it the force is exactly
 * zero and the player feels nothing at all. It only bites when they are about
 * to lose the pad entirely.
 *
 * What did change is the shape, and what the corrections push on:
 *
 * - A **cone converging on a point**, not on a 3km strip. 200m of lateral slack
 *   at 1.6km out, 8m at the pad. A much smaller target — but the aircraft can
 *   stop and correct, which a fixed-wing cannot.
 * - The vertical correction moves the **collective**, not the pitch. On the
 *   rotary model pitch is speed; pushing it to fix an altitude error would
 *   quietly shove the aircraft along the approach instead of down it.
 * - The lateral correction steers when the aircraft is moving and **slides it**
 *   when it is not, mirroring what bank does in `flightModel`. Yawing a
 *   stationary helicopter toward the pad achieves nothing except a bad heading
 *   score at touchdown.
 */

/** Lateral half-width of the funnel. */
const LATERAL_AT_PAD = 8; // m
const LATERAL_AT_RANGE = 200; // m

/**
 * Vertical slack above the path. Generous: being high over a pad is entirely
 * recoverable — lower the collective — and it never puts terrain in the way.
 */
const VERTICAL_AT_PAD = 12; // m
const VERTICAL_AT_RANGE = 120; // m

/**
 * Slack *below* the path has to be tighter, and proportional to how high the
 * path actually is. A symmetric funnel cannot catch an undershoot at all: the
 * slack would be wider than the path's own height for most of the approach, so
 * "too low" becomes unreachable and the aircraft is free to descend into the
 * ground short of the pad. That is the most common way a beginner loses the
 * pad, so it is the one the funnel most needs to catch. A unit test covers it.
 */
const BELOW_FRACTION = 0.4;
const BELOW_FLOOR = 8; // m

/** How hard the funnel pushes at its hardest. Low enough to stay imperceptible. */
const LATERAL_AUTHORITY = 0.25;
const VERTICAL_AUTHORITY = 0.3;

/** The collective the funnel asks for when you are badly off the path. */
const RECOVERY_COLLECTIVE = 0.35; // -1..1

export { idealAltitude };

/**
 * Runs inside the fixed step, after stepFlight. Also writes the deviation
 * figures the guidance meshes read — computing them here means the renderer
 * never has to, and never allocates doing it.
 */
export function correct(f: Flight, pad: Pad, dt: number): void {
  const dist = pad.z - f.pos.z;
  f.distToPad = dist;
  f.latError = f.pos.x - pad.x;

  if (f.onGround) {
    f.gsError = f.pos.y - pad.elevation;
    f.funnelDev = 0;
    return;
  }

  const ideal = idealAltitude(pad, dist);
  const dx = f.latError;
  const dy = f.pos.y - ideal;
  f.gsError = dy;

  // Past the pad the funnel stops narrowing and simply holds at its tightest,
  // so overflying and coming back is still guided rather than abandoned.
  const t = clamp(dist / APPROACH_LENGTH, 0, 1);
  const allowedLateral = LATERAL_AT_PAD + t * LATERAL_AT_RANGE;

  const above = VERTICAL_AT_PAD + t * VERTICAL_AT_RANGE;
  const below = Math.min(above, (ideal - pad.elevation) * BELOW_FRACTION + BELOW_FLOOR);
  const allowedVertical = dy > 0 ? above : below;

  // Worst of the two axes, normalised. 0 is centred, 1 is at the edge — this is
  // what turns the chevrons from green to amber.
  f.funnelDev = Math.max(Math.abs(dx) / allowedLateral, Math.abs(dy) / allowedVertical);

  if (Math.abs(dx) > allowedLateral) {
    const push = Math.min((Math.abs(dx) - allowedLateral) / allowedLateral, 1) * LATERAL_AUTHORITY;
    const turning = turnAuthority(f.speed);

    // Moving: point back at the pad. atan2(-dx, dist) because a positive
    // heading walks toward +X — see the axis convention in pad.ts.
    if (turning > 0) {
      f.heading = damp(f.heading, Math.atan2(-dx, Math.max(dist, 1)), push * turning, dt);
    }
    // Slow or stopped: slide toward it instead. -dx because latSpeed is
    // positive to the right and dx is positive when right of the pad.
    if (turning < 1) {
      const slide = Math.sign(-dx) * Math.min(Math.abs(dx), 4);
      f.latSpeed = damp(f.latSpeed, slide, push * (1 - turning), dt);
    }
  }

  if (Math.abs(dy) > allowedVertical) {
    const push =
      Math.min((Math.abs(dy) - allowedVertical) / allowedVertical, 1) * VERTICAL_AUTHORITY;
    f.collective = damp(f.collective, dy > 0 ? -RECOVERY_COLLECTIVE : RECOVERY_COLLECTIVE, push, dt);
  }
}
