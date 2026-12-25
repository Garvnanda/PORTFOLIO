import { DECK_RADIUS, distanceTo, type Pad } from './pad';
import type { Flight } from './state';

/**
 * Altitude callouts for whoever is flying by hand, each at most once per approach. Order
 * matters: the first three are heights in feet above the deck, and the last fires on position.
 */
export type Callout = 'five-hundred' | 'one-hundred' | 'fifty' | 'over-the-pad';

const M_TO_FT = 3.28084;

const HEIGHTS: readonly { readonly name: Callout; readonly feet: number }[] = [
  { name: 'five-hundred', feet: 500 },
  { name: 'one-hundred', feet: 100 },
  { name: 'fifty', feet: 50 },
];

let lastFeet = 0;
let saidPad = false;
/** Index into HEIGHTS of the next one due: a hover that bobs across 100ft must not repeat it. */
let next = 0;

/** Call after the aircraft has been put somewhere, or the jump in height reads as a descent. */
export function resetCallouts(f: Flight, pad: Pad): void {
  lastFeet = (f.pos.y - pad.elevation) * M_TO_FT;
  saidPad = false;
  next = 0;
  while (next < HEIGHTS.length && HEIGHTS[next].feet >= lastFeet) next++;
}

/** Returns the callout that just became due, or null. Allocates nothing. */
export function checkCallout(f: Flight, pad: Pad): Callout | null {
  const feet = (f.pos.y - pad.elevation) * M_TO_FT;
  const descending = feet < lastFeet;
  lastFeet = feet;
  if (f.onGround) return null;

  if (descending && next < HEIGHTS.length && feet <= HEIGHTS[next].feet) {
    return HEIGHTS[next++].name;
  }

  if (!saidPad && descending && distanceTo(pad, f.pos.x, f.pos.z) <= DECK_RADIUS) {
    saidPad = true;
    return 'over-the-pad';
  }
  return null;
}
