import { clamp, damp } from './flightModel';
import { distanceTo, type Pad } from './pad';
import { aim, takeAim, turn } from './route';
import { groundHeight, roofAt, TOWN } from './site';
import type { Flight } from './state';

/**
 * What keeps somebody who flies by hand out of trouble. There is no way to crash, so there
 * has to be something in the way of trying to. Nothing here can be felt until it is needed.
 *
 * `helm` works before the step, on the controls: it does what somebody has their hands off, and
 * nothing that they are doing themselves. `assist` works after it, on the aircraft.
 */
const LOOK = 3; // s ahead
const CLEAR = 9; // m over a roof, and over the ground after a take-off
const WALL = 1.3; // s from a wall, when it starts to brake
const BRAKE_K = 12; // 1/s, against a stick held right forward
const LIFT_K = 4; // 1/s
const NUDGE = 8; // m/s
/** How hard the edge of town and the top of the sky push back, for every metre past them. */
const EDGE_K = 0.8; // 1/s

/** Over a deck, this near and this low, the aircraft is drawn to the middle of it. */
const NEAR = 30; // m
const LOW = 40; // m
const PULL = 0.35; // m/s for every metre off the middle
const PULL_MOST = 2.4; // m/s
const STILL = 9; // m/s, and only when it has slowed down for it

/** Coming up to the pad it is bound for, low enough to mean it, it goes no faster than it can stop. */
const NEARING = 170; // m
const SLOWEST = 3.5; // m/s, over the pad
const BACK = 100; // m
const SLOWING = 0.26; // m/s more for every metre there is left
const EASE_OFF = 13; // m/s^2

const SQUARE_UP = 9; // m
const WAIT = 12; // m above the deck
const FACING = 0.8; // rad/s

/** Held on the line to the next ring while nobody is steering. */
const STEER = 0.5; // rad/s, at the most
const STEER_FROM = 0.9; // rad off the nose. Further round than that it is not where they are going.
/** And at its height, once nobody has touched the lever for a while. */
const HANDS_OFF = 1.6; // s
const LEVEL = 60; // m. Further off than that, somebody wants to be where they are.
/** Lifting off for whoever asked to be: to just under the first ring, or until they take the lever. */
const UNDER = 4; // m

let idle = 0; // s since the lever was moved
let lifting = false;
/** Where this last put the lever. A slow frame runs more than one step, and the second finds it there. */
let put = 0;
/** The take-off, done for them. `R`, the autopilot and any use of the lever put an end to it. */
export function liftOff(yes: boolean): void {
  lifting = yes;
  idle = yes ? HANDS_OFF : 0;
}

/** Runs inside the fixed step, before `stepFlight`, for hand flying only. */
export function helm(f: Flight, pad: Pad, dt: number): void {
  const lever = f.inThrottle !== 0 && f.inThrottle !== put;
  idle = lever ? 0 : idle + dt;
  if (lever) lifting = false;
  else f.inThrottle = 0;
  takeAim(pad);
  work(f, pad, dt);
  put = lever ? 0 : f.inThrottle;
}

function work(f: Flight, pad: Pad, dt: number): void {
  if (lifting) {
    if (f.pos.y > aim.y - UNDER && f.pos.y - groundHeight(f.pos.x, f.pos.z) > CLEAR) lifting = false;
    f.inThrottle = lifting ? 1 : 0;
    return;
  }
  if (f.onGround) return;
  const steering = f.inRoll !== 0 || f.inYaw !== 0;
  const over = f.pos.y - pad.elevation;
  if (f.speed < 6) {
    const distance = distanceTo(pad, f.pos.x, f.pos.z);
    // Over the deck, round to face what is written there. It is what they came to read.
    if (!steering && distance < SQUARE_UP && over < LOW) f.heading += clamp(turn(f.heading, pad.heading) * 1.4, -FACING, FACING) * dt;
    // And down to where the last of it is a short way, if they have come in high.
    if (idle > HANDS_OFF && over > WAIT && distance < NEAR) f.inThrottle = -Math.min((over - WAIT) * 0.11, 0.6);
    return;
  }
  const off = turn(f.heading, Math.atan2(aim.x - f.pos.x, aim.z - f.pos.z));
  if (!steering && Math.abs(off) < STEER_FROM) f.heading += clamp(off * 1.2, -STEER, STEER) * dt;
  const up = aim.y - f.pos.y;
  // The lever moves by itself, and can be seen to.
  if (idle > HANDS_OFF && Math.abs(up) < LEVEL && Math.abs(off) < 1.2) f.inThrottle = clamp(up * 0.11, -0.55, 0.8);
}

/** Runs inside the fixed step, after `stepFlight`, for hand flying only. */
export function assist(f: Flight, pad: Pad, dt: number): void {
  const distance = distanceTo(pad, f.pos.x, f.pos.z);
  f.distToPad = distance;
  if (f.onGround) return;

  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  // Stopped in front of a wall with the stick still forward, it has to go on looking over it.
  const speed = f.inPitch < 0 ? Math.max(f.speed, NUDGE) : f.speed;
  const vx = sin * speed - cos * f.latSpeed;
  const vz = cos * speed + sin * f.latSpeed;
  let short = 0; // m
  let wall = false;
  for (let i = 1; i <= 8; i++) {
    const t = (LOOK * i) / 8;
    const roof = roofAt(f.pos.x + vx * t, f.pos.z + vz * t);
    if (roof === 0) continue;
    short = Math.max(short, roof + CLEAR - f.pos.y);
    if (t <= WALL && roof + 3 > f.pos.y) wall = true;
  }
  // Not over the roof it is coming down on: that one it is allowed to land on.
  if (short > 0 && vx * vx + vz * vz > 9) f.collective = damp(f.collective, 1, LIFT_K * clamp(short / 8, 0, 1), dt);
  if (wall) {
    f.speed = damp(f.speed, 0, BRAKE_K, dt);
    f.latSpeed = damp(f.latSpeed, 0, BRAKE_K, dt);
  }

  const out = Math.sqrt((f.pos.x - TOWN.x) ** 2 + (f.pos.z - TOWN.z) ** 2);
  if (out > TOWN.radius) {
    const back = ((out - TOWN.radius) * EDGE_K * dt) / out;
    f.pos.x -= (f.pos.x - TOWN.x) * back;
    f.pos.z -= (f.pos.z - TOWN.z) * back;
  }
  if (f.pos.y > TOWN.ceiling) f.pos.y -= (f.pos.y - TOWN.ceiling) * EDGE_K * dt;

  const over = f.pos.y - pad.elevation;
  // Or it is behind them and they are turning back to it, which at full speed is a circle round
  // it that never gets there.
  const ahead = (sin * (pad.x - f.pos.x) + cos * (pad.z - f.pos.z)) / Math.max(distance, 1);
  if (distance < NEARING && over < LOW * 1.7 && f.speed > 0 && (ahead > 0.5 || (f.inRoll !== 0 && distance < BACK))) {
    f.speed += clamp(SLOWEST + distance * SLOWING - f.speed, -EASE_OFF * dt, 0);
  }
  if (distance < NEAR && distance > 0.2 && over < LOW && vx * vx + vz * vz < STILL * STILL) {
    const pull = (Math.min(distance * PULL, PULL_MOST) / distance) * dt;
    f.pos.x += (pad.x - f.pos.x) * pull;
    f.pos.z += (pad.z - f.pos.z) * pull;
  }
}

/** A step up of more than this is a wall, and not something to be standing on. */
const LEDGE = 1; // m

/**
 * Touchdown, or running into something.
 *
 * `justTouched` is raised here and lowered by whoever consumes it. Clearing it on the next
 * step looks equivalent and is not: below 60fps two steps run per frame, so the flag would be
 * gone before the frame loop ever saw it, and above 60fps a frame can run no steps at all and
 * see the same touchdown twice.
 */
export function checkGround(f: Flight): void {
  if (f.onGround) return;
  const surface = groundHeight(f.pos.x, f.pos.z);
  if (f.pos.y > surface) return;
  // Nor is anything that was met on the way up. Unless there is nowhere clear to put it back to.
  if ((surface - f.pos.y > LEDGE || f.vs > 0) && f.prevPos.y >= groundHeight(f.prevPos.x, f.prevPos.z)) {
    f.pos.x = f.prevPos.x;
    f.pos.z = f.prevPos.z;
    f.speed = f.latSpeed = 0;
    return;
  }
  f.pos.y = surface;
  f.onGround = true;
  f.justTouched = true;
}
