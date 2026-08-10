import type { Flight } from './state';

/**
 * One key, always correct.
 *
 * Space does whatever the situation calls for, and the HUD says what that is.
 * No chorded shortcuts: undiscoverable, awkward, and defeated by keyboard
 * ghosting. If the prompt is absent, Space does nothing.
 */
export type Phase = 'briefing' | 'flying' | 'landed' | 'chapter';

export type ContextLabel = 'START' | 'GEAR UP' | 'GEAR DOWN' | 'OPEN CHAPTER';

/** Below this the gear is expected down; roughly 2,600ft. */
const GEAR_DOWN_ALT = 800; // m
/** Above this, and climbing, the gear may come up. */
const GEAR_UP_ALT = 400; // m
/** Slow enough to be taxiing rather than rolling out. */
const CHAPTER_SPEED = 5; // m/s

export function contextAction(f: Flight, phase: Phase): ContextLabel | null {
  if (phase === 'briefing') return 'START';
  if (phase === 'chapter') return null;

  if (f.onGround) return f.speed < CHAPTER_SPEED ? 'OPEN CHAPTER' : null;

  if (!f.gearDown && f.pos.y < GEAR_DOWN_ALT) return 'GEAR DOWN';

  // TECHNICAL.md offers GEAR UP on altitude alone, which means that descending
  // through 800m you are told to lower the gear and then immediately told to
  // raise it again. Gated on climbing, so the prompt only appears when raising
  // the gear is actually what you'd want.
  if (f.gearDown && f.pos.y > GEAR_UP_ALT && f.vs > 0) return 'GEAR UP';

  return null;
}
