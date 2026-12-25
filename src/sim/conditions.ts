import { clamp } from './flightModel';

/** Mutable on purpose, like TUNING: set by the knob in the cockpit, read every step. */
export const wind = { x: 0 }; // m/s of steady crosswind, positive toward +X

/** Below this height the ground shelters the aircraft and the wind dies off. */
const SHELTER_HEIGHT = 30; // m
/**
 * What is left of the wind at the surface. Keeps the drift it causes at touchdown under
 * grading's free allowance: harder to line up, not impossible to land.
 */
const SURFACE_FRACTION = 0.4;

export function windAt(height: number): number {
  const t = clamp(height / SHELTER_HEIGHT, 0, 1);
  return wind.x * (SURFACE_FRACTION + (1 - SURFACE_FRACTION) * t);
}
