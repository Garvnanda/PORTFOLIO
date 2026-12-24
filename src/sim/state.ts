import { idealAltitude, PAD, START_DISTANCE } from './pad';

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
  heading: number; // rad, 0 = pointed at the pad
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

  /** 0..1 of flight RPM. Drives the blades and the rotor sound from one number. */
  rotor: number;

  onGround: boolean;
  /** Raised on touchdown by `checkGround`; the consumer lowers it. */
  justTouched: boolean;

  // Written by approach.ts every step, read by the guidance meshes. Derived
  // values live here rather than being recomputed per frame in the renderer.
  distToPad: number; // m, negative once past the pad
  latError: number; // m, +right of the pad centre in world terms (+X)
  gsError: number; // m, + above the approach path
  /** 0 = dead centre, 1 = at the funnel edge, >1 = being pushed back. */
  funnelDev: number;
}

/** Entry speed. A cruise-ish 78kt, comfortably inside what the cyclic commands. */
const START_SPEED = 40; // m/s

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
    latSpeed: 0,
    vs: 0,
    collective: 0,
    inPitch: 0,
    inRoll: 0,
    inThrottle: 0,
    rotor: 0,
    onGround: false,
    justTouched: false,
    distToPad: 0,
    latError: 0,
    gsError: 0,
    funnelDev: 0,
  };
}

/**
 * Puts the aircraft back on a stabilised approach, `dist` metres out and on the
 * approach path. Mutates in place — no allocation, so this is safe to call from
 * anywhere including mid-frame.
 */
export function resetFlight(f: Flight, dist = START_DISTANCE): void {
  f.pos.x = PAD.x;
  f.pos.y = idealAltitude(PAD, dist);
  f.pos.z = PAD.z - dist;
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
  f.latSpeed = 0;
  f.vs = 0;
  f.collective = 0;

  f.inPitch = 0;
  f.inRoll = 0;
  f.inThrottle = 0;

  f.onGround = false;
  f.justTouched = false;

  f.distToPad = dist;
  f.latError = 0;
  f.gsError = 0;
  f.funnelDev = 0;
}
