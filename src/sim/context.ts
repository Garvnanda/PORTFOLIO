import { groundDrift } from './flightModel';
import type { Flight } from './state';

/**
 * One key, always correct.
 *
 * Space does whatever the situation calls for, and the HUD says what that is.
 * No chorded shortcuts: undiscoverable, awkward, and defeated by keyboard
 * ghosting. If the prompt is absent, Space does nothing.
 *
 *   boot → briefing → flying → landed ⇄ chapter
 *                       ↑         ↓
 *                     cruise ← board
 */
export type Phase = 'boot' | 'briefing' | 'flying' | 'landed' | 'chapter' | 'board' | 'cruise';

/**
 * There are no gear prompts: the aircraft has skids. `DEPART` replaces
 * `OPEN CHAPTER` once this landing's chapter has been read, so the one key keeps
 * moving the visitor forward instead of offering the same page twice.
 */
export type ContextLabel = 'START' | 'OPEN CHAPTER' | 'DEPART';

/**
 * Settled enough to read a chapter rather than still sliding across the deck.
 * Tighter than the fixed-wing's 5 m/s, which was a taxi speed; a helicopter
 * that is still moving at 2 m/s has not finished landing.
 */
const CHAPTER_SPEED = 2; // m/s

export function contextAction(f: Flight, phase: Phase, chapterRead = false): ContextLabel | null {
  if (phase === 'briefing') return 'START';
  if (phase !== 'flying' && phase !== 'landed') return null;
  if (!f.onGround || groundDrift(f) >= CHAPTER_SPEED) return null;
  return chapterRead ? 'DEPART' : 'OPEN CHAPTER';
}
