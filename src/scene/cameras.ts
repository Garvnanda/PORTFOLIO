import { Euler, Quaternion, Vector3, type Group } from 'three';
import { clamp, damp, lerp, TUNING } from '../sim/flightModel';
import { lens, look } from '../sim/look';
import type { Phase } from '../sim/context';
import { nearestPad, type Pad } from '../sim/pad';
import { route, turn } from '../sim/route';
import { groundHeight, roofAt } from '../sim/site';
import { flight } from '../sim/state';
import { SIGN } from './city';
import { switches } from './switches';
import { HANDS_ON, headBack, SEAT, VIEWS, type CameraId } from './views';

/**
 * Where the camera is and what it points at, and, for whoever has not picked one, which of
 * them shows best what is happening. `CameraRig` runs the frame and asks this for both.
 */

/** Where the camera is this frame, before anybody leans in or anything shakes. */
export const seat = { position: new Vector3(), quaternion: new Quaternion(), fov: 62 };

/** Eye height above `flight.pos.y`, which is where the skids are. */
const EYE_HEIGHT = SEAT.y; // m

const _offset = new Vector3();
const _rigEuler = new Euler(0, 0, 0, 'YXZ');
const _aim = new Euler(0, 0, 0, 'YXZ');
const DEG = Math.PI / 180;

/**
 * On the pad the board on the terminal is what there is to look at, and two cameras miss it:
 * a screen held upright is too narrow for it, as it is to the left of the post in the
 * windscreen, and the nose camera looks down at the deck. So each is turned that far to begin with.
 */
const TO_BOARD = { yaw: 0.255, pitch: 0.24 } as const; // rad
const SETTLE_K = 3; // 1/s

/**
 * Coming in to land, the pad is under the panel from the seat and behind the aircraft from
 * outside: the one moment it has to be seen is the one it was hidden. So the pilot sits up tall
 * to look over the hood, the nose camera looks down, and the one behind climbs and drops back.
 * Over the hood it can be seen to within forty metres. After that there is `ui/HoverAid.tsx`.
 */
const FINAL = { from: 150, to: 45 } as const; // m from the pad
const FINAL_K = 1.5; // 1/s
const SIT_UP = 0.3; // m
const LOOK_DOWN = 8 * DEG;
const NOSE_DOWN = 24 * DEG;
const ABOVE = 25 * DEG;
/** And from high over the pad it has to look nearly straight down to have it in the picture. */
const HIGH = { from: 12, to: 36, more: 24 * DEG } as const; // m
const FURTHER = 0.42; // of the distance

/** Behind, but not bolted on: it comes round after the aircraft, so that a turn is seen as one. */
const FOLLOW_K = 2.7; // 1/s
const PITCH_SHARE = 0.25;
const BACK_WITH_SPEED = 0.14; // of the distance, at full speed
const OVER_GROUND = 2.2; // m
/** m. A tower beside it is not something to climb over. */
const HIGHEST_STEP = 12;
const STEP_K = 5; // 1/s
/** With a building behind it there is less room for the camera. In at once, and out again slowly. */
const IN_K = 8; // 1/s
const OUT_K = 1.6; // 1/s
const WALL_ROOM = 3; // m between the camera and what is behind it
const UNDER_IT = 2.5; // m between it and a roof
const CLOSEST = 0.4; // of the distance
/** While nobody is flying, it drifts round from one side to the other as it goes. */
const SWING = { from: -0.5, to: 0.62 } as const; // rad

let onPad = 1;
let final = 0;
let high = 0;
let followed = 0; // rad
let step = 0; // m
let share = 1;
let was: CameraId = 'first';

// --- The camera on a stand

/** Beside the pad, in metres ahead of it, to its right and above the deck. */
const LEAVING = { ahead: -21, right: 12, up: 6.5 } as const;
const ARRIVING = { ahead: 20, right: -13, up: 7.5 } as const;
export const stand = { x: 0, y: 0, z: 0, pad: null as Pad | null, arriving: false };
export function standBy(pad: Pad, arriving: boolean): void {
  const at = arriving ? ARRIVING : LEAVING;
  const [sin, cos] = [Math.sin(pad.heading), Math.cos(pad.heading)];
  stand.x = pad.x + sin * at.ahead - cos * at.right;
  stand.z = pad.z + cos * at.ahead + sin * at.right;
  stand.y = pad.elevation + at.up;
  stand.pad = pad;
  stand.arriving = arriving;
}

/**
 * On the ground, whole: the aircraft on its pad with the terminal behind it. It is the picture
 * beside every page, where all that is left of the window is a tall strip, so the one stands
 * above the other in it.
 */
const PLACE = { ahead: -27, right: 6, up: 5.4 } as const; // m, from the pad
/** The terminals are longer on the left, where the board is. */
const LOOKS_AT = { ahead: 26, right: -3, up: 4.6 } as const; // m
const PLACE_FOV = 48 * DEG;
/** Half the width of it, at a metre: what a narrow window opens up for, to have all of the board. */
const PLACE_HALF = 0.325;
/** A page takes this much of the window, as in `ui/page.css`, or all of one that is taller than wide. */
export const SHEET = 0.62;

/**
 * The start screen: on the river, looking up it at the name on the bridge, never quite still.
 * A little to one side, or letters twelve metres high look like something printed on the glass.
 */
const OPENING = { aside: -26, up: 4.8, away: 172, tallAway: 290, drift: 5, rate: 0.11 } as const; // m, rad/s
const OPENING_AT = { x: -4, y: 16 } as const; // m, the middle of what it looks at
/** Of the width of the window, for the name. */
const OPENING_FILLS = { wide: 0.68, tall: 0.88 } as const;
let adrift = 0; // rad

const WIDEST = 58 * DEG;
const TIGHTEST = 24 * DEG;
const OFF_CENTRE = 17 * DEG; // clear of the bar along the top

// --- The director

const WATCH_LEAVE = 3; // s, and after that it is a dot in an empty sky
const WATCH_ARRIVE = 7.4; // s before the skids are down
const OUTSIDE = 0.42; // of the way, and then in the seat
const LINGER = 1.7; // s on a landing by hand, before it is back in the seat
let still = 0; // s

/**
 * The best one for right now. By hand that is from behind, where the pad can be seen all the
 * way down. Flown, it is what somebody would have cut together: the take-off from the ground,
 * the city going by, the seat, and the landing from beside the pad.
 *
 * @param calm no cuts: for whoever has asked their computer for less movement.
 */
export function direct(now: CameraId, flying: boolean, down: boolean, byHand: boolean, calm: boolean, dt: number): CameraId {
  if (!flying) {
    still += dt;
    // Whoever flies is back in the seat. Whoever is flown has the place itself to look at.
    return down && still > LINGER ? (byHand ? 'first' : 'stand') : now;
  }
  still = 0;
  if (byHand) return 'third';
  if (calm || route.to === null) return 'first';
  if (route.span - route.t < WATCH_ARRIVE) {
    if (stand.pad !== route.to || !stand.arriving) standBy(route.to, true);
    return 'stand';
  }
  if (route.t < WATCH_LEAVE && stand.pad !== null && !stand.arriving) return 'stand';
  // Whoever is looking round from out here is not cut off half way.
  return route.t < route.span * OUTSIDE || (now === 'third' && look.yaw !== 0) ? 'third' : 'first';
}

// --- Placing it

const smooth = (u: number): number => u * u * (3 - 2 * u);

/** What the view adds to the way the aircraft points, before anybody has looked around. */
export function rest(id: CameraId, flying: boolean, dt: number): void {
  onPad = damp(onPad, flying ? 0 : 1, SETTLE_K, dt);
  const near = flying ? smooth(clamp((FINAL.from - flight.distToPad) / (FINAL.from - FINAL.to), 0, 1)) : 0;
  final = damp(final, near, FINAL_K, dt);
  const over = flight.pos.y - (route.course?.elevation ?? 0);
  high = damp(high, near * clamp((over - HIGH.from) / (HIGH.to - HIGH.from), 0, 1), FINAL_K, dt);
  const view = VIEWS[id];
  lens.orbit = view.orbit;
  lens.pitch = -view.pitch - (id === 'first' ? HANDS_ON.pitch * switches.guide.value + LOOK_DOWN * final : id === 'heli' ? NOSE_DOWN * final - TO_BOARD.pitch * onPad : 0);
}

/**
 * Writes the interpolated aircraft state into the scene graph, and places the camera.
 *
 * The rig always carries the airframe's true attitude, so the aircraft is bolted
 * to the flight model no matter where the camera is standing. Only the camera
 * reads the view table.
 *
 * @param directed nobody picked this view, so it may move by itself.
 * @returns rad, the field of view this camera insists on, or 0.
 */
export function placeCamera(rig: Group | null, alpha: number, id: CameraId, phase: Phase, directed: boolean, dt: number): number {
  // Render between the last two physics steps. Without this, 60Hz physics on a
  // 144Hz display beats visibly.
  const x = lerp(flight.prevPos.x, flight.pos.x, alpha);
  const y = lerp(flight.prevPos.y, flight.pos.y, alpha);
  const z = lerp(flight.prevPos.z, flight.pos.z, alpha);
  const pitch = lerp(flight.prevPitch, flight.pitch, alpha);
  const roll = lerp(flight.prevRoll, flight.roll, alpha);
  const heading = lerp(flight.prevHeading, flight.heading, alpha);

  // heading + PI: the aircraft flies toward +Z and everything with a forward
  // axis looks down its own -Z, so it has to be turned around.
  if (rig) {
    rig.position.set(x, y + EYE_HEIGHT, z);
    rig.rotation.set(pitch, heading + Math.PI, -roll);
  }

  const cut = id !== was;
  was = id;
  if (id === 'stand') {
    if (phase === 'boot') return fromTheRiver(dt);
    if (phase !== 'flying') return ofPlace(nearestPad(x, z));
    if (stand.pad !== null) return fromStand(x, y + 1.6, z, stand.pad);
  }

  const view = VIEWS[id];
  // Aim first: an orbiting view places itself relative to where it is looking,
  // so the rotation has to be settled before the position is worked out.
  if (view.orbit) {
    const behind = turn(followed, heading);
    // The first frame, a page turned to at another place, a new practice landing.
    followed = cut || Math.abs(behind) > 1.4 ? heading : followed + behind * (1 - Math.exp(-FOLLOW_K * dt));
    const swing = directed && route.to !== null ? lerp(SWING.from, SWING.to, smooth(clamp(route.t / (route.span * OUTSIDE), 0, 1))) : 0;
    const down = view.pitch + switches.chaseAngle.value * DEG + ABOVE * final + HIGH.more * high;
    _aim.set(pitch * PITCH_SHARE - down + look.pitch, followed + Math.PI + look.yaw + swing, -roll * view.rollGain);
    const back = 1 + FURTHER * final + BACK_WITH_SPEED * clamp(flight.speed / TUNING.MAX_SPEED, 0, 1);
    // Fixed in the camera's own frame: dragging to look swings the camera
    // around the aircraft and the aircraft stays centred.
    _offset.set(view.dx, view.dy * (1 - 0.7 * final), view.dz * switches.chase.value * back).applyEuler(_aim);
    const floor = groundHeight(x + _offset.x, z + _offset.z) + OVER_GROUND - (y + EYE_HEIGHT);
    const up = floor > _offset.y && floor - _offset.y < HIGHEST_STEP ? floor - _offset.y : 0;
    step = cut ? up : damp(step, up, STEP_K, dt);
    _offset.y += step;
    const free = clear(x, y + EYE_HEIGHT, z);
    share = cut ? free : damp(share, free, free < share ? IN_K : OUT_K, dt);
    // Whatever the easing says, never as far as the wall itself.
    share = Math.min(share, free + (WALL_ROOM - 0.5) / _offset.length());
    _offset.multiplyScalar(share);
  } else {
    // Fixed to the airframe: dragging to look turns the camera in place, the
    // way a head in a seat or a camera bolted to a nose does.
    const seated = id === 'first';
    const back = seated ? switches.guide.value : 0;
    // Not while leaning in to something on the panel: that was worked out from straight ahead.
    const aside = seated && lens.aspect < 0.75 ? TO_BOARD.yaw * onPad * Math.max(look.zoom * 2 - 1, 0) : 0;
    _aim.set(pitch + lens.pitch + look.pitch, heading + Math.PI + look.yaw + aside, -roll * view.rollGain);
    _offset.set(view.dx + switches.seatSide.value, view.dy + switches.seatHeight.value, view.dz - switches.seatReach.value);
    if (seated) {
      _offset.y += SIT_UP * final;
      _offset.z += headBack(back * (1 - final), -look.pitch);
    }
    _rigEuler.set(pitch, heading + Math.PI, -roll);
    _offset.applyEuler(_rigEuler);
  }

  seat.position.set(x + _offset.x, y + EYE_HEIGHT + _offset.y, z + _offset.z);
  seat.quaternion.setFromEuler(_aim);
  return 0;
}

/** How much of the way out along `_offset` there is before a building, 0 to 1. */
function clear(x: number, y: number, z: number): number {
  const length = _offset.length();
  for (let s = 1; s < length + WALL_ROOM; s++) {
    const k = s / length;
    if (roofAt(x + _offset.x * k, z + _offset.z * k) + UNDER_IT > y + _offset.y * k) return clamp((s - WALL_ROOM) / length, CLOSEST, 1);
  }
  return 1;
}

/** From one point to another, level. */
function aimFrom(fx: number, fy: number, fz: number, tx: number, ty: number, tz: number): void {
  const dx = tx - fx;
  const dz = tz - fz;
  _aim.set(Math.atan2(ty - fy, Math.sqrt(dx * dx + dz * dz)), Math.atan2(-dx, -dz), 0);
  seat.position.set(fx, fy, fz);
  seat.quaternion.setFromEuler(_aim);
}

function ofPlace(pad: Pad): number {
  const sin = Math.sin(pad.heading);
  const cos = Math.cos(pad.heading);
  aimFrom(
    pad.x + sin * PLACE.ahead - cos * PLACE.right, pad.elevation + PLACE.up, pad.z + cos * PLACE.ahead + sin * PLACE.right,
    pad.x + sin * LOOKS_AT.ahead - cos * LOOKS_AT.right, pad.elevation + LOOKS_AT.up, pad.z + cos * LOOKS_AT.ahead + sin * LOOKS_AT.right,
  );
  // The same with the page open and shut, so that nothing jumps when it closes.
  const beside = lens.aspect > 1 ? lens.aspect * (1 - SHEET) : lens.aspect;
  return Math.max(PLACE_FOV, 2 * Math.atan(PLACE_HALF / beside));
}

function fromTheRiver(dt: number): number {
  adrift += OPENING.rate * dt;
  const tall = lens.aspect < 1;
  const away = tall ? OPENING.tallAway : OPENING.away;
  aimFrom(OPENING.aside + OPENING.drift * Math.sin(adrift), OPENING.up + 0.4 * Math.sin(adrift * 0.7), SIGN.z - away, OPENING_AT.x, OPENING_AT.y, SIGN.z);
  return 2 * Math.atan(SIGN.half / (tall ? OPENING_FILLS.tall : OPENING_FILLS.wide) / away / lens.aspect);
}

/** Turned to between the aircraft and the pad, and open as wide as it takes for both. */
function fromStand(x: number, y: number, z: number, pad: Pad): number {
  const ax = x - stand.x;
  const ay = y - stand.y;
  const az = z - stand.z;
  const bx = pad.x - stand.x;
  const by = pad.elevation - stand.y;
  const bz = pad.z - stand.z;
  const a = Math.sqrt(ax * ax + ay * ay + az * az);
  const b = Math.sqrt(bx * bx + by * by + bz * bz);
  const apart = Math.acos(clamp((ax * bx + ay * by + az * bz) / (a * b), -1, 1));
  // The aircraft is the nearer to the middle of the two: it is the one that moves. When there is
  // no having both in the picture, as when it leaves right overhead, it is the aircraft that is.
  const toPad = Math.min(0.42, OFF_CENTRE / apart);
  const dx = (ax / a) * (1 - toPad) + (bx / b) * toPad;
  const dy = (ay / a) * (1 - toPad) + (by / b) * toPad;
  const dz = (az / a) * (1 - toPad) + (bz / b) * toPad;
  _aim.set(Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)), Math.atan2(-dx, -dz), 0);
  seat.position.set(stand.x, stand.y, stand.z);
  seat.quaternion.setFromEuler(_aim);
  // Room round whichever is nearer. Twelve metres of rotor at thirty metres is a third of a radian.
  const fov = clamp(apart * 1.35 + 11 / Math.min(a, b), TIGHTEST, WIDEST);
  return lens.aspect < 1 ? Math.min(fov * 1.5, 1.6) : fov;
}
