/**
 * Where the player is looking, relative to whatever the current view points at.
 *
 * Drag-to-look rather than pointer lock: the switcher and the credit line are
 * both real controls on this page, and a view that swallows the cursor to look
 * around would take them away. Double-click re-centres, because a player who
 * has dragged 100 degrees off the nose has no other way back.
 *
 * Same shape as `input.ts` — one mutable module-level object, read by the frame
 * loop through a ref, never React state. Pure TypeScript: no three, no React.
 */

export interface Look {
  /** rad, + = looking to the player's left (adds to the camera's Y rotation). */
  yaw: number;
  /** rad, + = looking up. */
  pitch: number;
}

/** rad per pixel dragged. A 400px sweep is a little over a quarter turn. */
const SENSITIVITY = 0.0035; // rad/px

/**
 * Clamps, in radians. Yaw stops short of straight behind so the player always
 * has some of the aircraft in frame to orient by; pitch stops short of
 * vertical, where a YXZ camera gimbal-locks and the horizon spins.
 */
const YAW_LIMIT = 110 * (Math.PI / 180); // rad
const PITCH_LIMIT = 55 * (Math.PI / 180); // rad

export const look: Look = { yaw: 0, pitch: 0 };

/** Tighter limits for a head in a seat, which cannot turn as far as a chase camera orbits. */
const SEAT_YAW_LIMIT = 70 * (Math.PI / 180); // rad
const SEAT_PITCH_LIMIT = 35 * (Math.PI / 180); // rad

/** How long the view stays where it was dragged before easing back to the nose. */
const RECENTRE_AFTER = 2; // s
const RECENTRE_K = 2.5; // 1/s
let idle = 0; // s since the last drag

let dragging = false;
let lastX = 0;
let lastY = 0;

const clamp = (v: number, limit: number): number =>
  v < -limit ? -limit : v > limit ? limit : v;

/**
 * Per-frame upkeep for the views that sit inside the airframe: hold the tighter
 * clamp, and drift back to straight ahead once left alone — a pilot who has
 * glanced sideways wants the pad back without having to go and find it.
 *
 * Not called for the orbiting view, where wherever you parked it is the point.
 */
export function stepSeatLook(dt: number, recentre: boolean): void {
  look.yaw = clamp(look.yaw, SEAT_YAW_LIMIT);
  look.pitch = clamp(look.pitch, SEAT_PITCH_LIMIT);
  idle = dragging ? 0 : idle + dt;
  if (!recentre || idle < RECENTRE_AFTER) return;
  const keep = Math.exp(-RECENTRE_K * dt);
  look.yaw *= keep;
  look.pitch *= keep;
}

function onPointerDown(e: PointerEvent): void {
  // Only the canvas starts a drag. Buttons and links on top of it are controls,
  // not scenery, and dragging off one must not swing the view.
  if (!(e.target instanceof HTMLCanvasElement)) return;
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
}

/**
 * Applies a drag, in pixels. Split out from the listener so the sign
 * convention is pinned by a test rather than by squinting at a screenshot:
 * dragging right looks right, dragging up looks up, which is the direct
 * mapping a flight sim uses rather than the inverted grab-the-world one a map
 * viewer does.
 *
 * Looking right is a *negative* yaw — the camera's Y rotation runs the other
 * way — which is exactly the kind of thing that gets "fixed" backwards later.
 */
export function applyDrag(dxPixels: number, dyPixels: number): void {
  look.yaw = clamp(look.yaw - dxPixels * SENSITIVITY, YAW_LIMIT);
  look.pitch = clamp(look.pitch - dyPixels * SENSITIVITY, PITCH_LIMIT);
  idle = 0;
}

function onPointerMove(e: PointerEvent): void {
  if (!dragging) return;
  applyDrag(e.clientX - lastX, e.clientY - lastY);
  lastX = e.clientX;
  lastY = e.clientY;
}

function onPointerUp(): void {
  dragging = false;
}

/** Back to looking straight ahead. Called on double-click and on view change. */
export function resetLook(): void {
  look.yaw = 0;
  look.pitch = 0;
}

function onDoubleClick(e: MouseEvent): void {
  if (e.target instanceof HTMLCanvasElement) resetLook();
}

/** Returns a cleanup function — call it from an effect so HMR doesn't stack listeners. */
export function initLook(): () => void {
  addEventListener('pointerdown', onPointerDown);
  addEventListener('pointermove', onPointerMove);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', onPointerUp);
  addEventListener('dblclick', onDoubleClick);
  // Alt-tabbing mid-drag otherwise leaves the view stuck to the mouse.
  addEventListener('blur', onPointerUp);
  return () => {
    removeEventListener('pointerdown', onPointerDown);
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerup', onPointerUp);
    removeEventListener('pointercancel', onPointerUp);
    removeEventListener('dblclick', onDoubleClick);
    removeEventListener('blur', onPointerUp);
    onPointerUp();
  };
}
