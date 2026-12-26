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
  /** Share of the normal field of view. Under 1 is leaning in. */
  zoom: number;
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

export const look: Look = { yaw: 0, pitch: 0, zoom: 1 };

/** Closest the eye can lean in: a lens a ninth as wide reads the lettering on a key. */
const ZOOM_MIN = 0.11;
const ZOOM_PER_NOTCH = 0.0011; // per px of wheel travel
const LEAN_K = 7; // 1/s
/** Where the head is on its way to, once something has been clicked for a closer look. */
const lean = { on: false, yaw: 0, pitch: 0, zoom: 1 };
/** The view it is leaning about, which only the camera knows. rad. */
export const lens = { pitch: 0, fov: 1, aspect: 1, orbit: false };
/**
 * `gain` multiplies how far a drag turns the head. `busy` is the pointer resting on a control;
 * `held` is it having hold of one, when a drag is that control's and not the head's.
 */
export const drag = { gain: 1, busy: false, held: false };

/** Tighter limits for a head in a seat, which cannot turn as far as a chase camera orbits. */
const SEAT_YAW_LIMIT = 70 * (Math.PI / 180); // rad
const SEAT_PITCH_LIMIT = 60 * (Math.PI / 180); // rad, down to the back of the pedestal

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
  // Whoever has leaned in is reading something, and wants it to stay put.
  if (lean.on || look.zoom < 0.99) {
    idle = 0;
    return;
  }
  idle = dragging || drag.busy || drag.held ? 0 : idle + dt;
  if (!recentre || idle < RECENTRE_AFTER) return;
  const keep = Math.exp(-RECENTRE_K * dt);
  look.yaw *= keep;
  look.pitch *= keep;
}

function onPointerDown(e: PointerEvent): void {
  // Only the canvas starts a drag. Buttons and links on top of it are controls,
  // not scenery, and dragging off one must not swing the view.
  if (!(e.target instanceof HTMLCanvasElement) || drag.held) return;
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
}

/**
 * Applies a drag, in pixels. Split out from the listener so the sign
 * convention is pinned by a test rather than by squinting at a screenshot:
 * dragging right looks right, dragging up looks up, which is the direct
 * mapping a flight sim uses rather than the inverted grab-the-world one a map
 * viewer does. The owner had that one for a day (2026-12-26), whole and for up and down only, and
 * asked for this one back.
 *
 * Looking right is a *negative* yaw — the camera's Y rotation runs the other
 * way — which is exactly the kind of thing that gets "fixed" backwards later.
 */
export function applyDrag(dxPixels: number, dyPixels: number): void {
  // Leaning in magnifies the hand's movement as well as the picture.
  const k = SENSITIVITY * drag.gain * look.zoom;
  lean.on = false;
  look.yaw = clamp(look.yaw - dxPixels * k, YAW_LIMIT);
  look.pitch = clamp(look.pitch - dyPixels * k, PITCH_LIMIT);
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

/** rad below straight ahead, from where the head is down at the lower panel and not up at the screens. */
const DOWN = 0.35;
export const lookingDown = (): boolean => look.pitch < -DOWN;

/** Back to looking straight ahead. Called on view change. */
export function resetLook(): void {
  look.yaw = 0;
  look.pitch = 0;
  look.zoom = 1;
  lean.on = false;
}

/** Per-frame, in every view: the way to wherever the last click or wheel asked for. */
export function stepLean(dt: number): void {
  if (!lean.on) return;
  const k = 1 - Math.exp(-LEAN_K * dt);
  look.yaw += (lean.yaw - look.yaw) * k;
  look.pitch += (lean.pitch - look.pitch) * k;
  look.zoom += (lean.zoom - look.zoom) * k;
  // From down at the lower panel the lens has a short way back, and the head a long one.
  const off = Math.max(Math.abs(look.yaw - lean.yaw), Math.abs(look.pitch - lean.pitch));
  if (lean.zoom < 1 || look.zoom < 0.995 || off > 0.002) return;
  look.zoom = 1;
  lean.on = false;
}

/** The same, but turning the head there rather than arriving. */
export const lookAhead = (): void => leanTo(0, 0, 1);

/** rad, less than from one key to the next. */
const SAME = 0.006;
/** Eases the head round to a point and in toward it. A second time, back out again. */
export function leanTo(yaw: number, pitch: number, zoom: number): void {
  // Not by zoom: the lens widens with speed, so the same screen asks for a new one every time. And
  // not to the last digit: somebody still sitting back a little sees it from slightly elsewhere.
  const there = lean.on && lean.zoom < 1 && Math.abs(lean.yaw - yaw) < SAME && Math.abs(lean.pitch - pitch) < SAME;
  lean.on = true;
  lean.yaw = there ? 0 : yaw;
  lean.pitch = there ? 0 : pitch;
  lean.zoom = there ? 1 : Math.max(zoom, ZOOM_MIN);
}

/**
 * Leans in on whatever is under the pointer: that spot stays where it is on the screen while
 * everything round it spreads.
 */
function onWheel(e: WheelEvent): void {
  if (!(e.target instanceof HTMLCanvasElement)) return;
  const from = lean.on ? lean.zoom : look.zoom;
  const to = Math.min(1, Math.max(ZOOM_MIN, from * Math.exp(e.deltaY * ZOOM_PER_NOTCH)));
  const x = (e.clientX / innerWidth) * 2 - 1;
  const y = 1 - (e.clientY / innerHeight) * 2;
  const half = Math.tan(lens.fov / 2);
  const across = Math.atan(x * half * lens.aspect * from) - Math.atan(x * half * lens.aspect * to);
  const up = Math.atan(y * half * from) - Math.atan(y * half * to);
  const yaw = lean.on ? lean.yaw : look.yaw;
  const pitch = lean.on ? lean.pitch : look.pitch;
  lean.on = true;
  lean.zoom = to;
  if (lens.orbit) {
    lean.yaw = yaw;
    lean.pitch = pitch;
    return;
  }
  lean.yaw = to === 1 ? 0 : clamp(yaw - across / Math.cos(lens.pitch + pitch), SEAT_YAW_LIMIT);
  lean.pitch = to === 1 ? 0 : clamp(pitch + up, SEAT_PITCH_LIMIT);
}

function onDoubleClick(e: MouseEvent): void {
  // Two clicks on a knob are two clicks on a knob.
  if (e.target instanceof HTMLCanvasElement && !drag.busy) lookAhead();
}

/** Returns a cleanup function — call it from an effect so HMR doesn't stack listeners. */
export function initLook(): () => void {
  addEventListener('pointerdown', onPointerDown);
  addEventListener('pointermove', onPointerMove);
  addEventListener('pointerup', onPointerUp);
  addEventListener('pointercancel', onPointerUp);
  addEventListener('dblclick', onDoubleClick);
  addEventListener('wheel', onWheel, { passive: true });
  // Alt-tabbing mid-drag otherwise leaves the view stuck to the mouse.
  addEventListener('blur', onPointerUp);
  return () => {
    removeEventListener('pointerdown', onPointerDown);
    removeEventListener('pointermove', onPointerMove);
    removeEventListener('pointerup', onPointerUp);
    removeEventListener('pointercancel', onPointerUp);
    removeEventListener('dblclick', onDoubleClick);
    removeEventListener('wheel', onWheel);
    removeEventListener('blur', onPointerUp);
    onPointerUp();
  };
}
