import { clamp } from './flightModel';

/**
 * What differs between the four pads, as far as the *sim* is concerned.
 *
 * Every pad is the same model at the same origin (ARCHITECTURE.md: "same
 * geometry kit, different palette, fog density, and wind constant"), so the
 * only one of those the flight model can feel is the wind. The look lives in
 * `scene/themes.ts`, indexed by the same pad number.
 */
export interface Conditions {
  /** Departure-board wording. Describes the lighting, not anything about the owner. */
  readonly time: string;
  readonly sky: string;
  /** m/s of steady crosswind at altitude, positive toward +X (the pilot's left). */
  readonly wind: number;
}

export const PAD_CONDITIONS: readonly Conditions[] = [
  { time: 'BEFORE DAWN', sky: 'CLEAR', wind: 0 },
  { time: 'LAST LIGHT', sky: 'LIGHT HAZE', wind: 0 },
  { time: 'AFTER DUSK', sky: 'FOG', wind: 0 },
  // 1.6 is about 40% of what full bank can cancel in the hover (see
  // LATERAL_GAIN in flightModel.ts): enough that you have to lean into it,
  // nowhere near enough to be blown off the pad.
  { time: 'NIGHT', sky: 'CROSSWIND', wind: 1.6 },
];

/** Player's override, picked on the departure board before an approach. */
export type Weather = 'forecast' | 'clear' | 'fog' | 'crosswind';
export const WEATHERS: readonly Weather[] = ['forecast', 'clear', 'fog', 'crosswind'];

const CROSSWIND = 1.6; // m/s, the same as pad 4's own

/** Wind at a pad once the player's choice is applied. */
export function windFor(pad: number, weather: Weather): number {
  if (weather === 'crosswind') return CROSSWIND;
  if (weather === 'clear') return 0;
  return PAD_CONDITIONS[pad].wind;
}

/** Mutable on purpose, like TUNING: set once per approach, read every step. */
export const wind = { x: 0 }; // m/s

/** Below this height the ground shelters the aircraft and the wind dies off. */
const SHELTER_HEIGHT = 30; // m
/**
 * What is left of the wind at the surface. Keeps the drift it causes at
 * touchdown under grading's free allowance, so pad 4 is harder to *line up*
 * rather than impossible to land cleanly on.
 */
const SURFACE_FRACTION = 0.4;

export function windAt(height: number): number {
  const t = clamp(height / SHELTER_HEIGHT, 0, 1);
  return wind.x * (SURFACE_FRACTION + (1 - SURFACE_FRACTION) * t);
}
