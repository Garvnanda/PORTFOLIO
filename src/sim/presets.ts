import { TUNING } from './flightModel';

/**
 * Player-facing flight settings.
 *
 * The seven constants are not a tuning exercise with one right answer — how
 * twitchy the controls should be and how fast the approach should run are
 * preferences, and they differ per player. So they are exposed as three
 * options, never as numbers: nobody arriving at a portfolio wants to be handed
 * a slider labelled `LAT_RATE`.
 *
 * Two independent settings:
 *   sensitivity → SPEED_RATE, VS_RATE, LAT_RATE   (how eagerly it answers the keys)
 *   speed       → CRUISE_SPEED, MAX_SPEED          (how fast the approach is)
 *
 * Phase 6 wires these to the overhead panel and persists the choice. Until then
 * the defaults apply and the dev panel switches between them.
 */
export type PresetLevel = 'low' | 'medium' | 'high';

/** Ordered least to most. The settings UI renders them in this order. */
export const PRESET_LEVELS: PresetLevel[] = ['low', 'medium', 'high'];

/** What a first-time visitor gets, having chosen nothing. */
export const DEFAULT_SENSITIVITY: PresetLevel = 'medium';
export const DEFAULT_SPEED: PresetLevel = 'medium';

interface Sensitivity {
  SPEED_RATE: number; // 1/s
  VS_RATE: number; // 1/s
  LAT_RATE: number; // 1/s
}

/** Low is a gentle ease onto every axis; high answers the keys almost instantly. */
export const SENSITIVITY_PRESETS: Record<PresetLevel, Sensitivity> = {
  low: { SPEED_RATE: 0.4, VS_RATE: 1.3, LAT_RATE: 1.3 },
  medium: { SPEED_RATE: 0.6, VS_RATE: 2.0, LAT_RATE: 2.0 },
  high: { SPEED_RATE: 0.9, VS_RATE: 3.0, LAT_RATE: 3.0 },
};

interface Speed {
  CRUISE_SPEED: number; // m/s with no Shift or Ctrl held
  MAX_SPEED: number; // m/s at full Shift
}

/**
 * The whole approach scales with this: slower gives more thinking time between
 * the aircraft and the pad, which is the single biggest lever on whether a
 * stranger lands first time.
 */
export const SPEED_PRESETS: Record<PresetLevel, Speed> = {
  low: { CRUISE_SPEED: 28, MAX_SPEED: 40 },
  medium: { CRUISE_SPEED: 40, MAX_SPEED: 55 },
  high: { CRUISE_SPEED: 55, MAX_SPEED: 75 },
};

/** Mutates TUNING in place — safe to call at any time, including mid-flight. */
export function applySensitivity(level: PresetLevel): void {
  const p = SENSITIVITY_PRESETS[level];
  TUNING.SPEED_RATE = p.SPEED_RATE;
  TUNING.VS_RATE = p.VS_RATE;
  TUNING.LAT_RATE = p.LAT_RATE;
}

export function applySpeed(level: PresetLevel): void {
  const p = SPEED_PRESETS[level];
  TUNING.CRUISE_SPEED = p.CRUISE_SPEED;
  TUNING.MAX_SPEED = p.MAX_SPEED;
}

/** Called once at boot. Phase 6 replaces the arguments with the stored choice. */
export function applyDefaults(): void {
  applySensitivity(DEFAULT_SENSITIVITY);
  applySpeed(DEFAULT_SPEED);
}
