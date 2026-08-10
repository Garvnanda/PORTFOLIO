/**
 * Runway geometry. Phase 5 turns this into one entry per airport; for now
 * there is exactly one, and it defines the world's frame of reference.
 *
 * AXIS CONVENTION — everything in sim/ depends on this:
 *
 *   The aircraft flies toward +Z. The threshold sits at z = 0 and the runway
 *   extends to z = +LENGTH. An approaching aircraft therefore has a negative
 *   pos.z, and `RUNWAY.z - pos.z` is the distance still to fly.
 *
 *   heading = 0 means "straight down the runway". Direction of travel is
 *   (sin heading, cos heading), so a *positive* heading walks the aircraft
 *   toward +X. Three.js is right-handed, so when facing +Z the pilot's right
 *   hand points toward -X — meaning a positive heading is a turn to the
 *   pilot's LEFT. See TURN_GAIN in flightModel.ts for why that matters.
 */
export interface Runway {
  x: number; // m, centreline
  z: number; // m, threshold
  elevation: number; // m AMSL
  length: number; // m
  halfWidth: number; // m
}

export const RUNWAY: Runway = {
  x: 0,
  z: 0,
  elevation: 0,
  length: 3000,
  halfWidth: 22.5, // m — a 45m runway, wide-body standard
};

/** Where a rewind puts you: far enough out to set up, close enough to not be a commute. */
export const REWIND_DISTANCE = 5000; // m from threshold

/** 3° glideslope, the real-world standard. */
export const GLIDESLOPE = (3 * Math.PI) / 180; // rad
