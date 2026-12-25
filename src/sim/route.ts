import { clamp, MAX_BANK, MAX_CYCLIC, TUNING } from './flightModel';
import type { Pad } from './pad';
import { roofAt } from './site';
import type { Flight } from './state';

/**
 * The way from wherever the aircraft is to standing on a pad: one curve over the ground, and
 * the rings that mark it. Whoever is flying follows the same one.
 *
 * The autopilot does not fly the flight model. A controller chasing a target overshoots, hunts
 * and takes as long as it takes; somebody who asked to be shown the projects wants to be there
 * in a known number of seconds, without a wobble. So the path is worked out once, at the start,
 * and the attitude, the levers and the instruments are worked back from it: they show what a
 * pilot would have had to do.
 *
 * It leaves the way it is going, and it arrives flying forwards, with the pad ahead and what is
 * written there behind it: the last stretch is what the visitor came for, so it is in the picture.
 */

/** Mutable on purpose, like TUNING: there is a knob for it in the cockpit. */
export const cruising = { speed: 46 }; // m/s

const LIFT = 1.7; // s going straight up before going anywhere
const SETTLE = 2.6; // s coming straight down at the end
const LONGEST = 20; // s, or it goes faster
/** Over every roof on the way by this much, and at least this far above the higher of the pads. */
const CLEAR = 13; // m
const CLIMB = 34; // m
/** Speeding up and slowing down, on average. The worst of either is half as much again. */
const SPEED_UP = 8.5; // m/s^2
const SLOW_DOWN = 6.5; // m/s^2
/** As much of a bend as there may be onto the last stretch. What is left is turned in the hover. */
const BEND = 1.6; // rad
/** Seconds for every radian of turning on the spot. */
const PIVOT = 1.55; // s
const HOP = 40; // m. Nearer than this it goes straight there.

/** Attitude. Gentler than the real thing: the horizon is all a passenger has. */
const NOSE_PER_G = 0.17; // rad
const NOSE_DOWN = 0.2; // rad
const NOSE_UP = 0.09; // rad, or the panel hides the place that is being landed at
const BANK_PER_G = 0.3; // rad
const BANK = MAX_BANK * 0.62; // rad
const LEAN_K = 3; // 1/s
const G = 9.81; // m/s^2

/** Still at both ends, in its slope as well. */
const ease = (u: number): number => u * u * u * (10 + u * (6 * u - 15));
const slope = (u: number): number => 30 * u * u * (1 - u) * (1 - u);
/** The same, and cheaper by a derivative: for speeds. */
const ramp = (u: number): number => u * u * (3 - 2 * u);
/** What is left of the speed it had at the start, as a distance: slope 1 at 0, nothing at 1. */
const run = (u: number): number => u - u * u * u * (6 - u * (8 - 3 * u));
const runSlope = (u: number): number => 1 - u * u * (18 - u * (32 - 15 * u));

/** The short way round. */
export const turn = (from: number, to: number): number => {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};

/** A ring in the air to fly through. Each one has something to say: see `store/library.ts`. */
export interface Gate {
  x: number;
  y: number;
  z: number;
  /** Which way through it. */
  sin: number;
  cos: number;
  caught: boolean;
}
export const MOST_GATES = 5;
export const GATE_RADIUS = 9; // m, as drawn
/** Nobody should have to aim: this near the middle counts. */
const CATCH = 17; // m
const FIRST_GATE = 70; // m from where it starts
const LAST_GATE = 80; // m from where it ends
const APART = 60; // m, at the least
const EASY = { from: 8, climb: 0.13 } as const; // m, and m for every metre along

export const route = {
  /** Where the autopilot is taking it. Null when nobody has asked, or somebody has the controls. */
  to: null as Pad | null,
  t: 0, // s since it set off
  span: 1, // s, all of it
  /** Where the way that was planned last leads to, whoever is flying it. */
  course: null as Pad | null,
  gates: Array.from({ length: MOST_GATES }, (): Gate => ({ x: 0, y: 0, z: 0, sin: 0, cos: 1, caught: false })),
  count: 0,
  /** The first that is still ahead. `count` once they are all behind. */
  next: 0,
};

const from = { x: 0, y: 0, z: 0, vy: 0, heading: 0, speed: 0 };
/** The two handles of the curve, in between. */
const mid = { x1: 0, z1: 0, x2: 0, z2: 0 };
let end: Pad;
let away = 0; // s before it moves off
let top = 0; // m
let up = 1; // s it takes to get there
let down = 0; // s, when it starts down again
let fastest = 0; // m/s
let speedingUp = 1; // s
let slowingDown = 1; // s
let moving = 1; // s from moving off to stopping
let offStart = 0; // rad between the way it stands and the way it goes
let offEnd = 0; // rad between the way it comes in and the way it has to stand
let k = 0; // how far along the curve, 0 to 1

/** Where the curve is and which way it goes, at `k`. */
const at = { x: 0, z: 0, dx: 0, dz: 0 };
function curve(u: number): void {
  const v = 1 - u;
  const [a, b, c, d] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
  at.x = a * from.x + b * mid.x1 + c * mid.x2 + d * end.x;
  at.z = a * from.z + b * mid.z1 + c * mid.z2 + d * end.z;
  const [e, f, g] = [3 * v * v, 6 * v * u, 3 * u * u];
  at.dx = e * (mid.x1 - from.x) + f * (mid.x2 - mid.x1) + g * (end.x - mid.x2);
  at.dz = e * (mid.z1 - from.z) + f * (mid.z2 - mid.z1) + g * (end.z - mid.z2);
}

/** m/s over the ground, so long after moving off. */
function pace(t: number): number {
  if (t <= 0) return from.speed;
  if (t >= moving) return 0;
  const start = from.speed + (fastest - from.speed) * ramp(Math.min(t / speedingUp, 1));
  return start * (1 - ramp(clamp((t - moving + slowingDown) / slowingDown, 0, 1)));
}

/** One step along the curve. Half way first, or a bend taken at speed comes out short. */
function along(t: number, dt: number): void {
  curve(k);
  const half = Math.min(k + (pace(t) * dt * 0.5) / Math.max(Math.hypot(at.dx, at.dz), 1e-3), 1);
  curve(half);
  k = Math.min(k + (pace(t + dt * 0.5) * dt) / Math.max(Math.hypot(at.dx, at.dz), 1e-3), 1);
  curve(k);
}

const within = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);
function height(t: number): number {
  const a = within(t, 0, up);
  return from.y + (top - from.y) * ease(a) + from.vy * up * run(a) - (top - end.elevation) * ease(within(t, down, route.span));
}

/** Highest roof under the rotor. */
function under(x: number, z: number): number {
  let most = 0;
  for (let dx = -8; dx <= 8; dx += 4) for (let dz = -8; dz <= 8; dz += 4) most = Math.max(most, roofAt(x + dx, z + dz));
  return most;
}

/** Works out how fast, for how long: the curve is `long` metres. */
function schedule(long: number): void {
  // A short way has no room to get up to speed in.
  const room = Math.sqrt((2 * long + (from.speed * from.speed) / SPEED_UP) / (1 / SPEED_UP + 1 / SLOW_DOWN));
  for (let v = cruising.speed; v < 80; v += 3) {
    fastest = Math.min(v, room);
    speedingUp = Math.max(Math.abs(fastest - from.speed) / SPEED_UP, 0.8);
    slowingDown = Math.max(fastest / SLOW_DOWN, 1.2);
    let ramps = ((from.speed + fastest) / 2) * speedingUp + (fastest / 2) * slowingDown;
    if (ramps > long) {
      // No room for that either: a hop, or it is nearly there and still going fast.
      if (from.speed < 1) fastest *= long / ramps;
      else {
        fastest = from.speed;
        speedingUp = 0.01;
        slowingDown = (2 * long) / from.speed;
      }
      ramps = long;
    }
    // Whatever the ramps do not cover is flown at one speed.
    moving = speedingUp + slowingDown + (long - ramps) / fastest;
    if (away + moving + SETTLE <= LONGEST || v >= room) return;
  }
}

/**
 * Once a flight, so it may allocate. `rings` is how many there are to be along the way, room
 * permitting. The autopilot goes up like a lift and then along; `byHand` they climb no faster
 * than somebody can who is going forward at the same time.
 */
export function planRoute(f: Flight, pad: Pad, rings = MOST_GATES, byHand = false): void {
  const [sin, cos] = [Math.sin(f.heading), Math.cos(f.heading)];
  const [vx, vz] = f.onGround ? [0, 0] : [sin * f.speed - cos * f.latSpeed, cos * f.speed + sin * f.latSpeed];
  end = pad;
  from.x = f.pos.x;
  from.y = f.pos.y;
  from.z = f.pos.z;
  from.speed = Math.hypot(vx, vz);
  from.vy = f.onGround ? 0 : f.vs;
  from.heading = f.heading;

  // Over the ground.
  const [dx, dz] = [pad.x - f.pos.x, pad.z - f.pos.z];
  const far = Math.max(Math.hypot(dx, dz), 0.01);
  const straight = Math.atan2(dx, dz);
  const off = turn(straight, pad.heading);
  const inward = far < HOP ? straight : straight + clamp(off, -BEND, BEND);
  const last = clamp(far * 0.45, Math.min(far * 0.33, 12), 170);
  mid.x2 = pad.x - Math.sin(inward) * last;
  mid.z2 = pad.z - Math.cos(inward) * last;
  // It goes off towards where the last stretch starts, or, in the air, the way it is going.
  const going = from.speed > 3 ? Math.atan2(vx, vz) : Math.atan2(mid.x2 - f.pos.x, mid.z2 - f.pos.z);
  const first = from.speed > 3 ? Math.max(far * 0.3, from.speed * 2.2) : far * 0.33;
  mid.x1 = f.pos.x + Math.sin(going) * first;
  mid.z1 = f.pos.z + Math.cos(going) * first;
  offStart = turn(going, f.heading);
  offEnd = turn(inward, pad.heading);

  let long = 0;
  for (let i = 0; i < 64; i++) {
    curve((i + 0.5) / 64);
    long += Math.hypot(at.dx, at.dz) / 64;
  }

  // Up and down. Flown through in the head first, and made higher or later until it is clear.
  away = f.onGround ? LIFT : 0;
  top = Math.max(f.onGround ? f.pos.y : 0, pad.elevation) + (far < HOP ? Math.max(f.pos.y - pad.elevation, 10) : CLIMB);
  let late = 0;
  const DT = 0.1; // s
  for (let tries = 0; tries < 30; tries++) {
    schedule(long);
    route.span = away + moving + SETTLE;
    up = Math.min(away + 5.5, route.span * 0.5);
    down = Math.max(route.span - SETTLE - 7 + late, up * 0.7);
    let short = 0; // m
    let when = 0;
    k = 0;
    for (let t = 0; t < route.span; t += DT) {
      along(t - away, DT);
      // Over the pads themselves is where it is allowed to be low.
      if (Math.hypot(at.x - from.x, at.z - from.z) < 14 || Math.hypot(at.x - pad.x, at.z - pad.z) < 14) continue;
      const roof = under(at.x, at.z);
      const lacks = roof > 0 ? roof + CLEAR * Math.min(1, 0.45 + Math.hypot(at.x - pad.x, at.z - pad.z) / 250) - height(t + DT) : 0;
      if (lacks > short) [short, when] = [lacks, t];
    }
    if (short < 0.2) break;
    if (when < up && f.onGround && away < 5) away += 0.4;
    else if (when > down && late < 3.5) late += 0.4;
    else top += Math.max(short, 1);
  }

  route.t = 0;
  route.to = null;
  route.course = pad;
  route.next = route.count = 0;
  if (long > FIRST_GATE + LAST_GATE) {
    const between = long - FIRST_GATE - LAST_GATE;
    route.count = Math.min(Math.floor(between / APART) + 1, rings, MOST_GATES);
    let [done, i] = [0, 0];
    k = 0;
    for (let t = 0; t < route.span && i < route.count; t += DT / 4) {
      along(t - away, DT / 4);
      done += pace(t - away) * (DT / 4);
      if (done < FIRST_GATE + (between * i) / Math.max(route.count - 1, 1)) continue;
      const g = route.gates[i++];
      const long2 = Math.hypot(at.dx, at.dz);
      g.x = at.x;
      g.y = byHand ? Math.max(Math.min(height(t), from.y + EASY.from + EASY.climb * done), under(at.x, at.z) + CLEAR) : height(t);
      g.z = at.z;
      g.sin = at.dx / long2;
      g.cos = at.dz / long2;
      g.caught = false;
    }
    route.count = i;
  }
  k = 0;
}

/** Hands it to the autopilot, along what was planned last. */
export function engage(): void {
  route.to = end;
}

/** No rings, nowhere to go. */
export function clearCourse(): void {
  route.course = route.to = null;
  route.count = route.next = 0;
}

let wasX = 0; // m/s
let wasZ = 0;

/** Moves the aircraft one step along. True once it is standing on the pad. */
export function stepRoute(f: Flight, dt: number): boolean {
  const pad = route.to!;
  f.prevPos.x = f.pos.x;
  f.prevPos.y = f.pos.y;
  f.prevPos.z = f.pos.z;
  f.prevPitch = f.pitch;
  f.prevRoll = f.roll;
  f.prevHeading = f.heading;
  const first = route.t === 0;
  along(route.t - away, dt);
  route.t += dt;
  const { t, span } = route;

  const speed = pace(t - away);
  const long = Math.max(Math.sqrt(at.dx * at.dx + at.dz * at.dz), 1e-3);
  const vx = (at.dx / long) * speed;
  const vz = (at.dz / long) * speed;
  const ax = first ? 0 : (vx - wasX) / dt;
  const az = first ? 0 : (vz - wasZ) / dt;
  wasX = vx;
  wasZ = vz;
  // The sums along the way come out a hand's breadth short of the pad, or past it.
  const home = ease(within(t, span - SETTLE - 2, span - SETTLE));
  f.pos.x = at.x + (pad.x - at.x) * home;
  f.pos.z = at.z + (pad.z - at.z) * home;

  f.pos.y = height(t);
  const a = within(t, 0, up);
  f.vs = ((top - from.y) * slope(a)) / up + from.vy * (a < 1 ? runSlope(a) : 0) - ((top - pad.elevation) * slope(within(t, down, span))) / (span - down);

  // It faces the way it goes, but for the start and the end.
  const facing = Math.min(Math.max(Math.abs(offStart) * PIVOT, 1.2), span * 0.5);
  const pivot = Math.max(Math.abs(offEnd) * PIVOT, 1.2);
  const way = Math.atan2(at.dx, at.dz) + offStart * (1 - ease(within(t, 0, facing))) + offEnd * ease(within(t, span - 0.6 - pivot, span - 0.6));
  const yaw = turn(f.heading, way);
  f.heading += yaw;

  // What all of that looks like from the seat, and what the levers would have been doing.
  const sin = Math.sin(f.heading);
  const cos = Math.cos(f.heading);
  f.speed = vx * sin + vz * cos;
  f.latSpeed = -vx * cos + vz * sin;
  const ahead = (ax * sin + az * cos) / G;
  const aside = (-ax * cos + az * sin) / G;
  const lean = 1 - Math.exp(-LEAN_K * dt);
  f.pitch += (clamp(-ahead * NOSE_PER_G - (0.05 * f.speed) / TUNING.MAX_SPEED, -NOSE_DOWN, NOSE_UP) - f.pitch) * lean;
  f.roll += (clamp(aside * BANK_PER_G, -BANK, BANK) - f.roll) * lean;
  f.collective = clamp(f.vs / TUNING.COLLECTIVE_K, -1, 1);
  f.inPitch = f.pitch / MAX_CYCLIC;
  f.inRoll = f.roll / MAX_BANK;
  f.inThrottle = f.collective;
  f.inYaw = clamp((-yaw / dt) * 1.2, -1, 1);
  f.distToPad = Math.sqrt((pad.x - f.pos.x) ** 2 + (pad.z - f.pos.z) ** 2);
  f.onGround = t >= span;
  if (t < span) return false;

  clearCourse();
  f.pos.x = pad.x;
  f.pos.z = pad.z;
  f.pos.y = pad.elevation;
  f.heading = f.prevHeading + turn(f.prevHeading, pad.heading);
  f.pitch = f.roll = f.vs = f.speed = f.latSpeed = f.inPitch = f.inRoll = f.inThrottle = f.inYaw = 0;
  f.justTouched = true;
  return true;
}

/**
 * What there is to see on the start screen: the aircraft going round the name on the first
 * bridge (`SIGN`, in `scene/city.ts`), low in front of the letters and over the top of them
 * behind. A test checks it against every roof on the way.
 */
export const LAP = { x: 0, z: -298, radius: 68, low: 12.5, high: 38, speed: 15 } as const; // m, m/s
let lap = 2.3; // rad round it, so that it begins by coming in from the left, in front
export function circle(f: Flight, dt: number): void {
  f.prevPos.x = f.pos.x;
  f.prevPos.y = f.pos.y;
  f.prevPos.z = f.pos.z;
  f.prevPitch = f.pitch;
  f.prevRoll = f.roll;
  f.prevHeading = f.heading;
  lap += (LAP.speed / LAP.radius) * dt;
  const half = (LAP.high - LAP.low) / 2;
  f.pos.x = LAP.x + LAP.radius * Math.sin(lap);
  f.pos.y = LAP.low + half + half * Math.cos(lap);
  f.pos.z = LAP.z + LAP.radius * Math.cos(lap);
  f.heading = lap + Math.PI / 2;
  f.vs = -half * Math.sin(lap) * (LAP.speed / LAP.radius);
  f.pitch = -0.05 + f.vs * 0.015;
  f.roll = -Math.atan((LAP.speed * LAP.speed) / (LAP.radius * 9.81));
  f.speed = LAP.speed;
  f.onGround = false;
}

/** Which ring was flown through in the last step, or -1. */
export function throughGate(f: Flight): number {
  const pad = route.course;
  if (pad === null) return -1;
  let caught = -1;
  for (let i = 0; i < route.count; i++) {
    const g = route.gates[i];
    if (g.caught) continue;
    const x = f.pos.x - g.x;
    const y = f.pos.y - g.y;
    const z = f.pos.z - g.z;
    const now = x * g.sin + z * g.cos;
    const before = (f.prevPos.x - g.x) * g.sin + (f.prevPos.z - g.z) * g.cos;
    if (before > 0 || now <= 0 || x * x + y * y + z * z > CATCH * CATCH) continue;
    g.caught = true;
    caught = i;
  }
  // On to the first that is neither behind it already nor further off than the pad is.
  const left = (pad.x - f.pos.x) ** 2 + (pad.z - f.pos.z) ** 2;
  let next = Math.max(route.next, caught + 1);
  while (next < route.count) {
    const g = route.gates[next];
    if (!g.caught && (pad.x - g.x) ** 2 + (pad.z - g.z) ** 2 < left) break;
    next++;
  }
  route.next = next;
  return caught;
}

/** What to steer for: the next ring, and after the last, the air over the pad. */
export const aim = { x: 0, y: 0, z: 0 };
const OVER_PAD = 13; // m
export function takeAim(pad: Pad): void {
  const g = route.course === pad && route.next < route.count ? route.gates[route.next] : null;
  aim.x = g ? g.x : pad.x;
  aim.y = g ? g.y : pad.elevation + OVER_PAD;
  aim.z = g ? g.z : pad.z;
}
