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
 */
export function checkGround(f: Flight): void {
  f.justTouched = false;
  if (f.onGround) return;

  const surface = groundHeight(PAD, f.pos.x, f.pos.z);
  if (f.pos.y > surface) return;

  const dx = f.pos.x - PAD.x;
  const dz = f.pos.z - PAD.z;
  const offset = Math.sqrt(dx * dx + dz * dz);
  const drift = Math.sqrt(f.speed * f.speed + f.latSpeed * f.latSpeed);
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
