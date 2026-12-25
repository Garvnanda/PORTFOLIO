import { groundDrift } from './flightModel';
import type { Flight } from './state';

/**
 * One key, always correct.
 *
 * Space does whatever the situation calls for, and the prompt says what that is.
 * No chorded shortcuts: undiscoverable, awkward, and defeated by keyboard
 * ghosting. If the prompt is absent, Space does nothing.
 *
 *   boot → landed → flying → landed …
 *            ⇅         │
 *            └─ page ←─┘     (any section, from anywhere, and it closes at its own pad)
 */
export type Phase = 'boot' | 'flying' | 'landed' | 'page';

/**
 * On a pad it is `READ`, for what is kept there, and `NEXT` once that has been read. On the
 * way to one it is `OPEN NOW`, for whoever would rather not wait. Somebody flying by hand can
 * be flown the rest of the way, `AUTOPILOT`, or, once it is beneath them, be set down: `LAND`.
 */
export type ContextLabel = 'READ' | 'NEXT' | 'OPEN NOW' | 'AUTOPILOT' | 'LAND';

/**
 * Settled enough to read rather than still sliding across the deck. A helicopter
 * that is still moving at 2 m/s has not finished landing.
 */
const SETTLED_SPEED = 2; // m/s

/** Near enough that all that is left is coming down. */
const LAND_WITHIN = 32; // m

/**
 * @param read what is kept at this pad has been opened.
 * @param byHand no autopilot.
 * @param onPad standing on one of the four, and not on some roof.
 */
export function contextAction(f: Flight, phase: Phase, read: boolean, byHand: boolean, onPad: boolean): ContextLabel | null {
  if (phase === 'flying') return !byHand ? 'OPEN NOW' : f.distToPad < LAND_WITHIN ? 'LAND' : 'AUTOPILOT';
  if (phase !== 'landed' || groundDrift(f) >= SETTLED_SPEED) return null;
  return !onPad ? 'AUTOPILOT' : read ? 'NEXT' : 'READ';
}
