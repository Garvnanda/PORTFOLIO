import { distanceTo, DECK_RADIUS, type Pad } from './pad';
import { aim, takeAim, turn } from './route';
import type { Flight } from './state';

/**
 * The one thing to do next, for somebody flying this for the first time. An instructor does
 * not read out the manual: they say "forward", and then they say "slow down".
 */
export type Cue = 'lift' | 'climb' | 'forward' | 'left' | 'right' | 'slow' | 'over' | 'down';

const OFF_COURSE = 0.34; // rad
const MOVING = 9; // m/s
const CLOSE = 70; // m
const LOW = 8; // m. Any lower and forward is into a fence.
const BELOW = 25; // m under the next ring. Less than that it gets there by itself.

/** Null while there is nothing to say: it is going the right way at a sensible speed. */
export function coach(f: Flight, pad: Pad): Cue | null {
  if (f.onGround) return 'lift';
  const distance = distanceTo(pad, f.pos.x, f.pos.z);
  if (distance <= DECK_RADIUS * 0.8 && f.speed < 8) return f.speed > 3 ? 'slow' : 'down';
  takeAim(pad);
  if (distance > CLOSE && f.pos.y < LOW) return 'lift';
  if (distance < CLOSE && f.speed > 7 + distance * 0.32) return 'slow';
  // Positive is to the left. See pad.ts.
  const off = turn(f.heading, Math.atan2(aim.x - f.pos.x, aim.z - f.pos.z));
  // Past it, stopping comes before turning round.
  if (distance < CLOSE && Math.abs(off) > 1 && f.speed > MOVING) return 'slow';
  if (Math.abs(off) > OFF_COURSE) return off > 0 ? 'left' : 'right';
  if (distance < CLOSE) return 'over';
  if (aim.y - f.pos.y > BELOW) return 'climb';
  return f.speed < MOVING ? 'forward' : null;
}
