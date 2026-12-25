import { clamp, damp, lerp } from './flightModel';
import { DECK, DECK_RADIUS, distanceTo, nearestPad, type Pad } from './pad';
import { aim, takeAim, turn } from './route';
import { CELL, groundHeight, isWater, roofAt, TOWN } from './site';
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
const BRAKING = 14; // m/s^2, what it can count on to stop short of a wall
const BRAKE_MOST = 24; // m/s^2, against a stick held right forward
const SAMPLE = 2.5; // m between looks along the way ahead
const LIFT_K = 4; // 1/s
const NUDGE = 8; // m/s

/**
 * Buildings are not to be touched, by any part of it: the rotor is 5.95 m from the mast to the
 * tips. Nearer and nearer a wall it goes towards it slower and slower, and never gets there; what
 * speed it has along the wall it keeps.
 */
const BODY = 8; // m
const REACH = 24; // m, from where a wall begins to matter
const BLEND = 1.2; // m further off than the nearest, and it hardly counts for which way is out
const OFF_K = 2.4; // m/s towards a wall for every metre there is left
const OFF_MOST = 5; // m/s back out, if it is too near already
/** A roof it has just sunk below is a wall all at once. It is felt as a hand, and harder the nearer. */
const HAND = { far: 50, near: 260 } as const; // m/s^2
const OVER = 2; // m. Any less than this above a roof, and the building is a wall
const HOVER = 2.8; // m over a roof, and no lower
const DOWN_K = 1.6; // 1/s
/** The river lies below its banks, and a deck above what it is on: neither edge is to be run into. */
const OVER_WATER = 2; // m above the streets
const EDGE_OF_DECK = { from: 14, over: 0.5 } as const; // m outside it, and above it
/** Lower than this is a kerb or the end of a bridge. */
const KERB = 1.5; // m
/** The roof with a deck on it is the one roof to come down to. */
const OWN_ROOF = 60; // m from the middle of the deck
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
  if (f.onGround) {
    keepOff(f, nearestPad(f.pos.x, f.pos.z), dt);
    return;
  }

  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  // Stopped in front of a wall with the stick still forward, it has to go on looking over it.
  const speed = f.inPitch < 0 ? Math.max(f.speed, NUDGE) : f.speed;
  const vx = sin * speed - cos * f.latSpeed;
  const vz = cos * speed + sin * f.latSpeed;
  let short = 0; // m
  const going = Math.sqrt(vx * vx + vz * vz);
  const from = nearestPad(f.pos.x, f.pos.z);
  let room = Infinity; // m to the first wall straight ahead
  for (let s = SAMPLE; s <= going * LOOK; s += SAMPLE) {
    const roof = roofAt(f.pos.x + (vx / going) * s, f.pos.z + (vz / going) * s);
    if (roof < KERB) continue;
    short = Math.max(short, roof + CLEAR - f.pos.y);
    if (room === Infinity && roof + over(roof, from, f) > f.pos.y) room = Math.max(s - BODY, 0);
  }
  // Not over the roof it is coming down on: that one it is allowed to land on.
  if (short > 0 && going > 3) f.collective = damp(f.collective, 1, LIFT_K * clamp(short / 8, 0, 1), dt);
  const now = Math.sqrt(f.speed * f.speed + f.latSpeed * f.latSpeed);
  const most = Math.sqrt(2 * BRAKING * room);
  if (now > most) {
    const slower = Math.max(most, now - BRAKE_MOST * dt) / now;
    f.speed *= slower;
    f.latSpeed *= slower;
  }
  keepOff(f, from, dt);

  const out = Math.sqrt((f.pos.x - TOWN.x) ** 2 + (f.pos.z - TOWN.z) ** 2);
  if (out > TOWN.radius) {
    const back = ((out - TOWN.radius) * EDGE_K * dt) / out;
    f.pos.x -= (f.pos.x - TOWN.x) * back;
    f.pos.z -= (f.pos.z - TOWN.z) * back;
  }
  if (f.pos.y > TOWN.ceiling) f.pos.y -= (f.pos.y - TOWN.ceiling) * EDGE_K * dt;

  const height = f.pos.y - pad.elevation;
  // Or it is behind them and they are turning back to it, which at full speed is a circle round
  // it that never gets there.
  const ahead = (sin * (pad.x - f.pos.x) + cos * (pad.z - f.pos.z)) / Math.max(distance, 1);
  if (distance < NEARING && height < LOW * 1.7 && f.speed > 0 && (ahead > 0.5 || (f.inRoll !== 0 && distance < BACK))) {
    f.speed += clamp(SLOWEST + distance * SLOWING - f.speed, -EASE_OFF * dt, 0);
  }
  if (distance < NEAR && distance > 0.2 && height < LOW && vx * vx + vz * vz < STILL * STILL) {
    const pull = (Math.min(distance * PULL, PULL_MOST) / distance) * dt;
    f.pos.x += (pad.x - f.pos.x) * pull;
    f.pos.z += (pad.z - f.pos.z) * pull;
  }
}

/** m there has to be between the skids and a roof, for that roof not to be a wall. */
function over(roof: number, pad: Pad, f: Flight): number {
  return roof <= pad.elevation && pad.elevation > DECK && distanceTo(pad, f.pos.x, f.pos.z) < OWN_ROOF ? -0.5 : OVER;
}

/** Holds it off what stands round it, and above what is under it. */
function keepOff(f: Flight, pad: Pad, dt: number): void {
  const { x, y, z } = f.pos;
  const c = Math.floor(x / CELL);
  const r = Math.floor(z / CELL);
  const cells = REACH / CELL;
  let nearest = REACH;
  let nx = 0;
  let nz = 0;
  let floor = isWater(x, z) ? OVER_WATER : -Infinity;
  const off = distanceTo(pad, x, z) - DECK_RADIUS;
  if (off > 0 && off < EDGE_OF_DECK.from && Math.abs(f.speed) > 2 && pad.elevation - groundHeight(x, z) < DECK * 2) floor = Math.max(floor, pad.elevation + EDGE_OF_DECK.over);
  for (let i = -cells; i <= cells; i++) {
    for (let j = -cells; j <= cells; j++) {
      const cx = (c + i + 0.5) * CELL;
      const cz = (r + j + 0.5) * CELL;
      const roof = roofAt(cx, cz);
      if (roof < KERB) continue;
      const ax = x - clamp(x, cx - CELL / 2, cx + CELL / 2);
      const az = z - clamp(z, cz - CELL / 2, cz + CELL / 2);
      const away = Math.sqrt(ax * ax + az * az);
      if (away >= REACH) continue;
      const margin = over(roof, pad, f);
      if (roof + margin > y) {
        // The nearest of it counts for nearly all: a sum, so that the way out turns and never jumps.
        const near = Math.exp(-away / BLEND);
        const middle = Math.max(Math.sqrt((x - cx) ** 2 + (z - cz) ** 2), 0.01);
        nx += ((x - cx) / middle) * near;
        nz += ((z - cz) / middle) * near;
        nearest = Math.min(nearest, away);
      } else if (margin > 0 && away < BODY) floor = Math.max(floor, roof + HOVER);
    }
  }

  const sink = Math.min((floor - y) * DOWN_K, OFF_MOST);
  if (f.vs < sink && !f.onGround) {
    f.pos.y += (sink - f.vs) * dt;
    f.vs = sink;
  }

  const n = Math.sqrt(nx * nx + nz * nz);
  if (n === 0) return;
  nx /= n;
  nz /= n;
  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  const out = (sin * f.speed - cos * f.latSpeed) * nx + (cos * f.speed + sin * f.latSpeed) * nz;
  const more = Math.max((BODY - nearest) * OFF_K, -REACH * OFF_K);
  const close = clamp((REACH - nearest) / (REACH - BODY), 0, 1) ** 2;
  const push = Math.min(Math.min(more, OFF_MOST) - out, lerp(HAND.far, HAND.near, close) * dt);
  if (push <= 0) return;
  f.pos.x += nx * push * dt;
  f.pos.z += nz * push * dt;
  f.speed += (sin * nx + cos * nz) * push;
  f.latSpeed += (sin * nz - cos * nx) * push;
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
