import type { Flight } from './state';

/**
 * One key, always correct.
 *
 * Space does whatever the situation calls for, and the HUD says what that is.
 * No chorded shortcuts: undiscoverable, awkward, and defeated by keyboard
 * ghosting. If the prompt is absent, Space does nothing.
 */
export type Phase = 'briefing' | 'flying' | 'landed' | 'chapter';

/**
 * **`GEAR UP` and `GEAR DOWN` are gone.** The EC135 has skids, so the whole
 * prompt was describing a control the aircraft does not have. TECHNICAL.md
 * offers the freed slot to something else; nothing has earned it, so it stays
 * empty rather than being filled for the sake of symmetry. Two labels is not a
 * poorer context system than four — it is a context system with nothing in it
 * that lies.
 */
export type ContextLabel = 'START' | 'OPEN CHAPTER';

/**
 * Settled enough to read a chapter rather than still sliding across the deck.
 * Tighter than the fixed-wing's 5 m/s, which was a taxi speed; a helicopter
 * that is still moving at 2 m/s has not finished landing.
 */
const CHAPTER_SPEED = 2; // m/s

export function contextAction(f: Flight, phase: Phase): ContextLabel | null {
  if (phase === 'briefing') return 'START';
  if (phase === 'chapter') return null;

  if (f.onGround) {
    // Total ground speed, not just the fore/aft component — a helicopter can
    // sit still on the nose axis while sliding sideways off the pad.
    const drift = Math.sqrt(f.speed * f.speed + f.latSpeed * f.latSpeed);
    return drift < CHAPTER_SPEED ? 'OPEN CHAPTER' : null;
  }

  return null;
}
