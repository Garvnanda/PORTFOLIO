import type { Flight } from './state';
import { RUNWAY } from './runway';

/** m/s to feet per minute — the unit every pilot judges a landing in. */
const MS_TO_FPM = 196.85;

/**
 * Touchdown detection. Phase 2 replaces the console line with `sim/grading.ts`
 * and a real score; for Phase 1 the numbers just need to be visible so the
 * tuning has something objective to aim at.
 */
export function checkGround(f: Flight): void {
  f.justTouched = false;
  if (f.onGround || f.pos.y > RUNWAY.elevation) return;

  const fpm = Math.abs(f.vs) * MS_TO_FPM;
  const centreline = f.pos.x - RUNWAY.x;
  const fromThreshold = f.pos.z - RUNWAY.z;

  f.pos.y = RUNWAY.elevation;
  f.onGround = true;
  f.justTouched = true;

  // Fires once per landing, not per frame — safe to allocate a string here.
  console.log(
    `TOUCHDOWN  ${fpm.toFixed(0)} fpm  |  centreline ${centreline.toFixed(1)} m  |  ` +
      `${fromThreshold.toFixed(0)} m past threshold  |  ${(f.speed * 1.94384).toFixed(0)} kt`,
  );
}
