import type { Flight } from './state';

/**
 * Five actions, no chords. W/S cyclic, A/D bank, Shift/Ctrl collective, Space
 * contextual, R rewind.
 *
 * E and Q are aliases for Shift and Ctrl, the way the arrows alias WASD, and they
 * are what the on-screen legend shows. Ctrl+W closes the tab and a page is not
 * allowed to stop it — which is exactly "nose down while descending" — and
 * tapping Shift five times opens the Windows Sticky Keys dialog.
 */
export const SIM_KEYS = new Set([
  'KeyW', 'KeyS', 'KeyA', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'ShiftLeft', 'ControlLeft', 'KeyE', 'KeyQ',
  'Space', 'KeyR',
]);

const held = new Set<string>();
/** Keys that went down since the last read — for one-shot actions like rewind. */
const pressed = new Set<string>();

/**
 * True inside a panel that owns the keyboard — boot, the departure board, the
 * overhead panel. Arrows and Space have to work as arrows and Space in there.
 */
const inPanel = (e: Event): boolean =>
  e.target instanceof Element && e.target.closest('[data-panel]') !== null;

function onKeyDown(e: KeyboardEvent): void {
  if (inPanel(e)) return;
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
  letGo();
}

/** The one defence there is against Ctrl+W: ask first, and only while Ctrl is down. */
function onBeforeUnload(e: BeforeUnloadEvent): void {
  if (held.has('ControlLeft')) e.preventDefault();
}

/** Returns a cleanup function — call it from an effect so HMR doesn't stack listeners. */
export function initInput(): () => void {
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);
  addEventListener('beforeunload', onBeforeUnload);
  return () => {
    removeEventListener('keydown', onKeyDown);
    removeEventListener('keyup', onKeyUp);
    removeEventListener('blur', onBlur);
    removeEventListener('beforeunload', onBeforeUnload);
    onBlur();
  };
}

/** A press that did not come from a key — the on-screen prompt, tapped or clicked. */
export function press(code: string): void {
  pressed.add(code);
}

/** Where the levers in the cockpit are being held with the pointer, each -1..1. Let go, they are all 0. */
export const grip = { pitch: 0, roll: 0, lift: 0, yaw: 0 };
export function letGo(): void {
  grip.pitch = grip.roll = grip.lift = grip.yaw = 0;
}

/** The keys it is flown with, as they lie on a keyboard, and which lever each of them moves which way. */
const MOVES = { Q: ['lift', -1], W: ['pitch', -1], E: ['lift', 1], A: ['roll', -1], S: ['pitch', 1], D: ['roll', 1] } as const;
export type FlownWith = keyof typeof MOVES;
/** Whether it is being asked for, by the key itself, the one on the screen or its lever. */
export function isAsked(f: Flight, key: FlownWith): boolean {
  const [lever, way] = MOVES[key];
  return way * (lever === 'lift' ? f.inThrottle : lever === 'pitch' ? f.inPitch : f.inRoll) > 0;
}
/** The key on the screen, for whoever has their hand on the mouse. */
export function holdKey(key: FlownWith, down: boolean): void {
  const [lever, way] = MOVES[key];
  grip[lever] = down ? way : 0;
}

const both = (key: number, lever: number): number => Math.max(-1, Math.min(1, key + lever));

const bit = (a: string, b?: string): number => (held.has(a) || (b !== undefined && held.has(b)) ? 1 : 0);

export function readInput(f: Flight): void {
  // W is nose down, S is nose up — stick-forward-is-down, as every sim does it.
  f.inPitch = both(bit('KeyS', 'ArrowDown') - bit('KeyW', 'ArrowUp'), grip.pitch);
  f.inRoll = both(bit('KeyD', 'ArrowRight') - bit('KeyA', 'ArrowLeft'), grip.roll);
  f.inThrottle = both(bit('ShiftLeft', 'KeyE') - bit('ControlLeft', 'KeyQ'), grip.lift);
  f.inYaw = grip.yaw;
}

/** Hands off — for the phases where nobody is flying. */
export function clearInput(f: Flight): void {
  f.inPitch = 0;
  f.inRoll = 0;
  f.inThrottle = 0;
  f.inYaw = 0;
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
