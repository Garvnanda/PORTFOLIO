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

  /**
   * rad, 0 = pointed at the pad. Nothing in this control scheme ever changes
   * it — there is no yaw input, and `A_D`/left-right is a direct sideways
   * translation, not a turn. It survives as a field rather than a constant
   * because Phase 5's pads are not all aligned the same way.
   */
  heading: number;
  prevHeading: number; // rad

  /** m/s along the nose. Never negative — see `TUNING.CRUISE_SPEED`. */
  speed: number;
  /** m/s sideways, positive to the pilot's right. Left/Right arrows drive it directly. */
  latSpeed: number;
  /** m/s vertical. Up/Down arrows drive it directly. */
  vs: number;

  /** -1..1, from the keyboard. Shift accelerates past cruise, Ctrl decelerates toward a stop. */
  inSpeed: number;
  /** -1..1 — Up/Down arrows, straight to vertical speed. */
  inAltitude: number;
  /** -1..1 — Left/Right arrows, straight to sideways speed. */
  inLateral: number;

  onGround: boolean;
  /** Set for exactly one step on touchdown, so the renderer can react once. */
  justTouched: boolean;

  /**
   * 0..1, fraction of flight RPM. Spins up once airborne, spins down once
   * parked — see `Helicopter.tsx`, which reads this directly rather than
   * through a prop, the same way `CameraRig` reads `flight` itself.
   */
  rotorSpeed: number;

  // Written by approach.ts every step, read by the guidance meshes. Derived
  // values live here rather than being recomputed per frame in the renderer.
  distToPad: number; // m, negative once past the pad
  latError: number; // m, +right of the pad centre in world terms (+X)
  gsError: number; // m, + above the approach path
  /** 0 = dead centre, 1 = at the funnel edge, >1 = being pushed back. */
  funnelDev: number;
}

/** Entry speed. Also the cruise speed with no input — see `TUNING.CRUISE_SPEED`. */
const START_SPEED = 40; // m/s

export const flight: Flight = createFlight();

function createFlight(): Flight {
  return {
    pos: { x: 0, y: 0, z: 0 },
    prevPos: { x: 0, y: 0, z: 0 },
    heading: 0,
    prevHeading: 0,
    speed: START_SPEED,
    latSpeed: 0,
    vs: 0,
    inSpeed: 0,
    inAltitude: 0,
    inLateral: 0,
    onGround: false,
    justTouched: false,
    // The briefing shows the aircraft already mid-approach, physics paused —
    // so the rotor has to look like it is already spinning before the first
    // physics step ever runs.
    rotorSpeed: 1,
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

  f.heading = PAD.heading;
  f.prevHeading = PAD.heading;

  f.speed = START_SPEED;
  f.latSpeed = 0;
  f.vs = 0;

  f.inSpeed = 0;
  f.inAltitude = 0;
  f.inLateral = 0;

  f.onGround = false;
  f.justTouched = false;
  f.rotorSpeed = 1;

  f.distToPad = dist;
  f.latError = 0;
  f.gsError = 0;
  f.funnelDev = 0;
}
