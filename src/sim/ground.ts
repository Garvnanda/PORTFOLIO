import { groundDrift } from './flightModel';
import type { Flight } from './state';
import { groundHeight, PAD } from './pad';

/** m/s to feet per minute — the unit every pilot judges a landing in. */
const MS_TO_FPM = 196.85;

/**
 * Touchdown detection.
 *
 * The surface is no longer one number. A runway is flush with the world; a
 * helipad deck stands above it, and landing beside the pad has to be possible
 * because there is no fail state. So the height under the skids is asked for
 * per position rather than read off a constant.
 *
 * `justTouched` is raised here and lowered by whoever consumes it. Clearing it
 * on the next step looks equivalent and is not: below 60fps two steps run per
 * frame, so the flag would be gone before the frame loop ever saw it, and above
 * 60fps a frame can run no steps at all and see the same touchdown twice.
 */
export function checkGround(f: Flight): void {
  if (f.onGround) return;

  const surface = groundHeight(PAD, f.pos.x, f.pos.z);
  if (f.pos.y > surface) return;

  const dx = f.pos.x - PAD.x;
  const dz = f.pos.z - PAD.z;
  const offset = Math.sqrt(dx * dx + dz * dz);
  const drift = groundDrift(f);
  const fpm = Math.abs(f.vs) * MS_TO_FPM;

  f.pos.y = surface;
  f.onGround = true;
  f.justTouched = true;

  // Fires once per landing, not per frame — safe to allocate a string here.
  console.log(
    `TOUCHDOWN  ${fpm.toFixed(0)} fpm  |  ${offset.toFixed(1)} m from the pad centre  |  ` +
      `${drift.toFixed(1)} m/s drift  |  ${offset <= PAD.deckRadius ? 'on the pad' : 'OFF THE PAD'}`,
  );
}
