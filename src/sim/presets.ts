import { TUNING } from './flightModel';

/**
 * Player-facing flight settings.
 *
 * The seven constants are not a tuning exercise with one right answer — how
 * twitchy the controls should be and how fast the approach should run are
 * preferences, and they differ per player. So they are exposed as three
 * options, never as numbers: nobody arriving at a portfolio wants to be handed
 * a slider labelled `CLIMB_GAIN`.
 *
 * Two independent settings:
 *   sensitivity → PITCH_RATE, ROLL_RATE, TURN_GAIN   (how eagerly it responds)
 *   speed       → MIN_SPEED, MAX_SPEED               (how fast the approach is)
 *
 * CLIMB_GAIN and THROTTLE_K are deliberately not exposed. They set the
 * aircraft's character rather than the player's comfort, and a player has no
 * way to form an opinion about "engine inertia" before they have flown.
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
  PITCH_RATE: number; // rad/s at full input
  ROLL_RATE: number; // rad/s at full input
  TURN_GAIN: number; // rad/s of heading per rad of bank
}

/**
 * Low is for someone who has never flown anything and is using a trackpad;
 * high is for someone who owns a stick. The spread on TURN_GAIN is deliberately
 * narrower than on the attitude rates — past about 0.8 the aircraft stops
 * feeling heavy and starts feeling like a car.
 */
export const SENSITIVITY_PRESETS: Record<PresetLevel, Sensitivity> = {
  low: { PITCH_RATE: 0.45, ROLL_RATE: 0.9, TURN_GAIN: 0.45 },
  medium: { PITCH_RATE: 0.7, ROLL_RATE: 1.4, TURN_GAIN: 0.6 },
  high: { PITCH_RATE: 1.05, ROLL_RATE: 2.1, TURN_GAIN: 0.8 },
};

interface Speed {
  MIN_SPEED: number; // m/s at idle
  MAX_SPEED: number; // m/s at full throttle
}

/**
 * The whole approach scales with this: slower gives more thinking time between
 * the aircraft and the runway, which is the single biggest lever on whether a
 * stranger lands first time.
 */
export const SPEED_PRESETS: Record<PresetLevel, Speed> = {
  low: { MIN_SPEED: 40, MAX_SPEED: 70 },
  medium: { MIN_SPEED: 55, MAX_SPEED: 90 },
  // High is deliberately past what an airliner does on approach (~70 m/s). A
  // grey box gives the eye almost nothing to measure speed against, so honest
  // numbers read as slow; this is the arcade setting and it should feel like it.
  high: { MIN_SPEED: 90, MAX_SPEED: 150 },
};

/** Mutates TUNING in place — safe to call at any time, including mid-flight. */
export function applySensitivity(level: PresetLevel): void {
  const p = SENSITIVITY_PRESETS[level];
  TUNING.PITCH_RATE = p.PITCH_RATE;
  TUNING.ROLL_RATE = p.ROLL_RATE;
  TUNING.TURN_GAIN = p.TURN_GAIN;
}

export function applySpeed(level: PresetLevel): void {
  const p = SPEED_PRESETS[level];
  TUNING.MIN_SPEED = p.MIN_SPEED;
  TUNING.MAX_SPEED = p.MAX_SPEED;
}

/** Called once at boot. Phase 6 replaces the arguments with the stored choice. */
export function applyDefaults(): void {
  applySensitivity(DEFAULT_SENSITIVITY);
  applySpeed(DEFAULT_SPEED);
}
