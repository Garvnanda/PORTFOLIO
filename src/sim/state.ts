import { APPROACH_HEIGHT, PADS, type Pad } from './pad';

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
  roll: number; // rad, positive = right side down
  heading: number; // rad, 0 = up the river. See pad.ts
  prevPitch: number; // rad
  prevRoll: number; // rad
  prevHeading: number; // rad

  /**
   * m/s along the nose. **Can be zero, and can be negative** — that is the
   * whole difference between this and the fixed-wing model it replaces. A
   * helicopter hovers and backs up; there is no stall speed to stay above.
   */
  speed: number;
  /** m/s sideways, positive to the pilot's right. Bank translates in the hover. */
  latSpeed: number;
  vs: number; // m/s, vertical
  /** -1..1, the smoothed collective lever. Vertical speed is this times a gain. */
  collective: number;

  inPitch: number; // -1..1, from the keyboard — cyclic fore/aft
  inRoll: number; // -1..1 — cyclic lateral
  inThrottle: number; // -1..1 — collective
  /** -1..1 — pedals, + to the right. No key has it: only the pedals themselves do. */
  inYaw: number;

  /** 0..1 of flight RPM. Drives the blades and the rotor sound from one number. */
  rotor: number;

  onGround: boolean;
  /** Raised on touchdown by `checkGround`; the consumer lowers it. */
  justTouched: boolean;

  /** m along the ground to the pad it is bound for. Written every step by whoever is flying. */
  distToPad: number;
}

/** Going past a practice approach's starting point. Slow enough to have time to think. */
const START_SPEED = 24; // m/s

export const flight: Flight = createFlight();

function createFlight(): Flight {
  return {
    pos: { x: PADS[0].x, y: PADS[0].elevation, z: PADS[0].z },
    prevPos: { x: PADS[0].x, y: PADS[0].elevation, z: PADS[0].z },
    pitch: 0,
    roll: 0,
    heading: 0,
    prevPitch: 0,
    prevRoll: 0,
    prevHeading: 0,
    speed: 0,
    latSpeed: 0,
    vs: 0,
    collective: 0,
    inPitch: 0,
    inRoll: 0,
    inThrottle: 0,
    inYaw: 0,
    rotor: 0,
    onGround: true,
    justTouched: false,
    distToPad: 0,
  };
}

/** Everything at rest, at a point, facing a way. Mutates in place, so it is safe mid-frame. */
function put(f: Flight, x: number, y: number, z: number, heading: number, speed: number): void {
  f.pos.x = f.prevPos.x = x;
  f.pos.y = f.prevPos.y = y;
  f.pos.z = f.prevPos.z = z;
  f.heading = f.prevHeading = heading;
  f.pitch = f.prevPitch = f.roll = f.prevRoll = 0;
  f.speed = speed;
  f.latSpeed = f.vs = f.collective = 0;
  f.inPitch = f.inRoll = f.inThrottle = f.inYaw = 0;
  f.justTouched = false;
}

/** Stands the aircraft on a pad, facing what there is to read. */
export function park(f: Flight, pad: Pad): void {
  put(f, pad.x, pad.elevation, pad.z, pad.heading, 0);
  f.onGround = true;
  f.distToPad = 0;
}

/** Puts it in the air `dist` metres out, pointed at the pad: another go at a landing. */
export function startApproach(f: Flight, pad: Pad, dist: number, height = APPROACH_HEIGHT): void {
  const { heading } = pad;
  put(f, pad.x - Math.sin(heading) * dist, pad.elevation + height, pad.z - Math.cos(heading) * dist, heading, START_SPEED);
  f.onGround = false;
  f.distToPad = dist;
}
