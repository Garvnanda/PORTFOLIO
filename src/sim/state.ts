import { GLIDESLOPE, RUNWAY, START_DISTANCE } from './runway';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * The mutable flight state. One instance, allocated once, mutated 60 times a
 * second forever. It never becomes React state and it is never copied — the
 * `prev*` fields exist so the renderer can interpolate between the last two
 * physics steps without anyone allocating a snapshot.
 */
export interface Flight {
  pos: Vec3; // m, world
  prevPos: Vec3; // m, state at the start of the last physics step

  pitch: number; // rad, positive = nose up
  roll: number; // rad, positive = right wing down
  heading: number; // rad, 0 = down the runway toward +Z
  prevPitch: number; // rad
  prevRoll: number; // rad
  prevHeading: number; // rad

  speed: number; // m/s, along the flight path
  vs: number; // m/s, vertical
  throttle: number; // 0..1

  inPitch: number; // -1..1, from the keyboard
  inRoll: number; // -1..1
  inThrottle: number; // -1..1

  onGround: boolean;
  /** Set for exactly one step on touchdown, so the renderer can react once. */
  justTouched: boolean;

  gearDown: boolean;
  /** 0 = up, 1 = down. Damped, so Phase 3 can drive a model straight off it. */
  gearPos: number;

  // Written by corridor.ts every step, read by the guidance meshes. Derived
  // values live here rather than being recomputed per frame in the renderer.
  distToThreshold: number; // m, negative once past the threshold
  latError: number; // m, +right of centreline in world terms (+X)
  gsError: number; // m, + above the glideslope
  /** 0 = dead centre, 1 = at the corridor edge, >1 = being pushed back. */
  corridorDev: number;
}

/** Cruise-ish entry speed. Sits mid-range so the player has authority both ways. */
const START_SPEED = 70; // m/s

export const flight: Flight = createFlight();

function createFlight(): Flight {
  return {
    pos: { x: 0, y: 0, z: 0 },
    prevPos: { x: 0, y: 0, z: 0 },
    pitch: 0,
    roll: 0,
    heading: 0,
    prevPitch: 0,
    prevRoll: 0,
    prevHeading: 0,
    speed: START_SPEED,
    vs: 0,
    throttle: 0,
    inPitch: 0,
    inRoll: 0,
    inThrottle: 0,
    onGround: false,
    justTouched: false,
    gearDown: false,
    gearPos: 0,
    distToThreshold: 0,
    latError: 0,
    gsError: 0,
    corridorDev: 0,
  };
}

/**
 * Puts the aircraft back on a stabilised approach, `dist` metres out and on the
 * glideslope. Mutates in place — no allocation, so this is safe to call from
 * anywhere including mid-frame.
 */
export function resetFlight(f: Flight, dist = START_DISTANCE): void {
  f.pos.x = RUNWAY.x;
  f.pos.y = RUNWAY.elevation + dist * Math.tan(GLIDESLOPE);
  f.pos.z = RUNWAY.z - dist;
  f.prevPos.x = f.pos.x;
  f.prevPos.y = f.pos.y;
  f.prevPos.z = f.pos.z;

  f.pitch = 0;
  f.roll = 0;
  f.heading = 0;
  f.prevPitch = 0;
  f.prevRoll = 0;
  f.prevHeading = 0;

  f.speed = START_SPEED;
  f.vs = 0;
  f.throttle = 0.5;

  f.inPitch = 0;
  f.inRoll = 0;
  f.inThrottle = 0;

  f.onGround = false;
  f.justTouched = false;

  // Gear starts down: a rewind puts you on final, where it belongs.
  f.gearDown = true;
  f.gearPos = 1;

  f.distToThreshold = dist;
  f.latError = 0;
  f.gsError = 0;
  f.corridorDev = 0;
}
