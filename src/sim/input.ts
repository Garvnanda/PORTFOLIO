import type { Flight } from './state';

/**
 * Three axes, no chords, arcade-direct.
 *
 * **Owner's call, 2026-08-17** — a deliberate departure from the cyclic and
 * collective the rotary rewrite shipped with, recorded in `PROGRESS.md`
 * ("Decision: arcade controls"). The owner flew that model and it still read
 * as an airplane: banking to turn, pitching to change speed. These keys drive
 * the aircraft's velocity directly instead:
 *
 * - Shift / Ctrl accelerate past cruise and decelerate toward a stop
 * - Up / Down climb and descend
 * - Left / Right translate sideways — never a turn, the aircraft's heading
 *   never changes on this control scheme
 *
 * W/A/S/D alias the arrows for players who reach for them out of habit; they
 * are not a second control, just another name for the same three axes.
 */
export const SIM_KEYS = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ControlLeft',
  'Space', 'KeyR',
]);

const held = new Set<string>();
/** Keys that went down since the last read — for one-shot actions like rewind. */
const pressed = new Set<string>();

function onKeyDown(e: KeyboardEvent): void {
  if (!held.has(e.code)) pressed.add(e.code);
  held.add(e.code);
  // Space scrolls, arrows scroll, Ctrl+key is a browser shortcut. Not here.
  if (SIM_KEYS.has(e.code)) e.preventDefault();
}

function onKeyUp(e: KeyboardEvent): void {
  held.delete(e.code);
}

/**
 * Alt-tabbing away mid-input leaves a key stuck down forever, and the aircraft
 * flies into the ground while the player is reading their email.
 */
function onBlur(): void {
  held.clear();
  pressed.clear();
}

/** Returns a cleanup function — call it from an effect so HMR doesn't stack listeners. */
export function initInput(): () => void {
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);
  return () => {
    removeEventListener('keydown', onKeyDown);
    removeEventListener('keyup', onKeyUp);
    removeEventListener('blur', onBlur);
    onBlur();
  };
}

const bit = (a: string, b?: string): number => (held.has(a) || (b !== undefined && held.has(b)) ? 1 : 0);

export function readInput(f: Flight): void {
  f.inSpeed = bit('ShiftLeft') - bit('ControlLeft');
  f.inAltitude = bit('ArrowUp', 'KeyW') - bit('ArrowDown', 'KeyS');
  f.inLateral = bit('ArrowRight', 'KeyD') - bit('ArrowLeft', 'KeyA');
}

/** True once per physical press. Consumes the press, so only one caller sees it. */
export function consumePress(code: string): boolean {
  if (!pressed.has(code)) return false;
  pressed.delete(code);
  return true;
}

/** Test seam — lets sim tests drive input without a DOM. */
export function setHeldForTest(codes: readonly string[]): void {
  held.clear();
  for (const c of codes) held.add(c);
}
