import { clamp, damp, lerp } from './flightModel';
import { DECK, DECK_RADIUS, distanceTo, nearestPad, type Pad } from './pad';
import { turn } from './route';
import { CELL, groundHeight, isWater, roofAt, TOWN } from './site';
import type { Flight } from './state';

/**
 * What keeps somebody who flies by hand out of trouble. There is no way to crash, so there
 * has to be something in the way of trying to.
 *
 * That is all it does. It never steers, and never goes anywhere by itself: with hands off, the
 * aircraft hovers where it is. The one exception is putting it down. Over a deck, with the lever
 * held down, it is helped to the middle and round to face the board, because nobody can see
 * what is straight underneath them.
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

/** Over a deck, this near and this low, it can be put down on the middle of it. */
const NEAR = 30; // m
const LOW = 40; // m
const PULL = 0.35; // m/s for every metre off the middle
const PULL_MOST = 2.4; // m/s
const STILL = 9; // m/s, and only when it has slowed down for it

const FACING = 0.8; // rad/s

/** The take-off, for whoever asked for one: this high, and then it is theirs. */
const UP_TO = 14; // m
let lifting = false;
/** Where this last put the lever. A slow frame runs more than one step, and the second finds it there. */
let put = 0;
/** `R`, the autopilot and any use of the lever put an end to it. */
export function liftOff(yes: boolean): void {
  lifting = yes;
  put = 0;
}

/** Runs inside the fixed step, before `stepFlight`, for hand flying only. */
export function helm(f: Flight): void {
  if (!lifting) return;
  if (f.inThrottle !== 0 && f.inThrottle !== put) lifting = false;
  else {
    lifting = f.pos.y - groundHeight(f.pos.x, f.pos.z) < UP_TO;
    f.inThrottle = put = lifting ? 1 : 0;
  }
}

/** Runs inside the fixed step, after `stepFlight`, for hand flying only. */
export function assist(f: Flight, pad: Pad, dt: number): void {
  f.distToPad = distanceTo(pad, f.pos.x, f.pos.z);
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

  // Coming down on a deck, whichever of the four it is.
  if (f.inThrottle >= 0) return;
  const off = distanceTo(from, f.pos.x, f.pos.z);
  if (off > NEAR || f.pos.y - from.elevation > LOW || vx * vx + vz * vz > STILL * STILL) return;
  f.heading += clamp(turn(f.heading, from.heading) * 1.4, -FACING, FACING) * dt;
  if (off < 0.2) return;
  const pull = (Math.min(off * PULL, PULL_MOST) / off) * dt;
  f.pos.x += (from.x - f.pos.x) * pull;
  f.pos.z += (from.z - f.pos.z) * pull;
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
