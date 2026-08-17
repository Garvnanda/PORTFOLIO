import { clamp, damp, TUNING } from './flightModel';
import { APPROACH_LENGTH, idealAltitude, type Pad } from './pad';
import type { Flight } from './state';

/**
 * The invisible approach funnel.
 *
 * The player has full control and cannot crash, so something has to keep them
 * pointed at the pad without ever feeling like it took the controls away. The
 * trick is unchanged from every version before this one: the correction scales
 * with how far *outside* the funnel you are, so inside it the force is exactly
 * zero and the player feels nothing at all. It only bites when they are about
 * to lose the pad entirely.
 *
 * **Rewritten for arcade controls, 2026-08-17.** The aircraft no longer turns —
 * there is no heading input, no bank, nothing to steer with — so the lateral
 * correction is now unconditionally a sideways push on `latSpeed`. The earlier
 * version blended between nudging the heading and nudging `latSpeed` depending
 * on how fast the aircraft was moving, because the flight model of that day
 * could still turn. It cannot any more, so that branch is gone rather than
 * kept as dead code that quietly never fires.
 *
 * The vertical correction pushes `vs` directly, in m/s — it used to push a
 * `collective` layer that does not exist any more, since Up/Down now drive
 * vertical speed with no intermediate lever.
 */

/** Lateral half-width of the funnel. */
const LATERAL_AT_PAD = 8; // m
const LATERAL_AT_RANGE = 200; // m

/**
 * Vertical slack above the path. Generous: being high over a pad is entirely
 * recoverable — bring the nose... no nose, just ease off Up — and it never
 * puts terrain in the way.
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

/** Corrective sideways speed, capped — a gentle nudge, not a snap back onto track. */
const RECOVERY_LATERAL = 4; // m/s

/** Corrective vertical speed, as a fraction of the aircraft's own maximum. */
const RECOVERY_VS_FRACTION = 0.5;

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
    // -dx because latSpeed is positive to the right and dx is positive when
    // right of the pad — sliding toward -dx walks it back to centre.
    const slide = Math.sign(-dx) * Math.min(Math.abs(dx), RECOVERY_LATERAL);
    f.latSpeed = damp(f.latSpeed, slide, push, dt);
  }

  if (Math.abs(dy) > allowedVertical) {
    const push = Math.min((Math.abs(dy) - allowedVertical) / allowedVertical, 1) * VERTICAL_AUTHORITY;
    const recovery = TUNING.VS_MAX * RECOVERY_VS_FRACTION;
    f.vs = damp(f.vs, dy > 0 ? -recovery : recovery, push, dt);
  }
}
