import { TUNING } from './flightModel';

/**
 * Player-facing flight settings.
 *
 * The seven constants are not a tuning exercise with one right answer — how
 * twitchy the controls should be and how fast the approach should run are
 * preferences, and they differ per player. So they are exposed as three
 * options, never as numbers: nobody arriving at a portfolio wants to be handed
 * a slider labelled `COLLECTIVE_LAG`.
 *
 * Two independent settings:
 *   sensitivity → CYCLIC_RATE, BANK_RATE, TURN_GAIN   (how eagerly it responds)
 *   speed       → MAX_SPEED, DRAG_K                   (how fast the approach is)
 *
 * COLLECTIVE_K and COLLECTIVE_LAG are deliberately not exposed. They set the
 * aircraft's character rather than the player's comfort, and a player has no
 * way to form an opinion about "rotor inertia" before they have flown.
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
  CYCLIC_RATE: number; // rad/s at full cyclic
  BANK_RATE: number; // rad/s at full cyclic
  TURN_GAIN: number; // rad/s of heading per rad of bank
}

/**
 * Low is for someone who has never flown anything and is using a trackpad;
 * high is for someone who owns a stick. The spread on TURN_GAIN is deliberately
 * narrower than on the attitude rates — past about 1.8 the aircraft stops
 * feeling heavy and starts feeling like a car. The middle one turns in 65 m at full speed,
 * which is what a town this size has room for.
 */
export const SENSITIVITY_PRESETS: Record<PresetLevel, Sensitivity> = {
  low: { CYCLIC_RATE: 0.7, BANK_RATE: 1.0, TURN_GAIN: 1.0 },
  medium: { CYCLIC_RATE: 1.1, BANK_RATE: 1.6, TURN_GAIN: 1.35 },
  high: { CYCLIC_RATE: 1.6, BANK_RATE: 2.3, TURN_GAIN: 1.7 },
};

interface Speed {
  MAX_SPEED: number; // m/s at full forward cyclic
  DRAG_K: number; // 1/s, how quickly speed follows the cyclic
}

/**
 * The whole approach scales with this: slower gives more thinking time between
 * the aircraft and the pad, which is the single biggest lever on whether a
 * stranger lands first time.
 *
 * There is no MIN_SPEED to pair with it any more. That is not an omission — a
 * helicopter's floor is a hover, at every setting, and the landing depends on
 * it. `DRAG_K` takes the slot instead, because at a higher top speed the
 * aircraft also has to shed it faster or the approach runs away from the
 * player.
 */
export const SPEED_PRESETS: Record<PresetLevel, Speed> = {
  low: { MAX_SPEED: 30, DRAG_K: 0.8 },
  medium: { MAX_SPEED: 40, DRAG_K: 0.7 },
  high: { MAX_SPEED: 58, DRAG_K: 0.6 },
};

/** Mutates TUNING in place — safe to call at any time, including mid-flight. */
export function applySensitivity(level: PresetLevel): void {
  const p = SENSITIVITY_PRESETS[level];
  TUNING.CYCLIC_RATE = p.CYCLIC_RATE;
  TUNING.BANK_RATE = p.BANK_RATE;
  TUNING.TURN_GAIN = p.TURN_GAIN;
}

export function applySpeed(level: PresetLevel): void {
  const p = SPEED_PRESETS[level];
  TUNING.MAX_SPEED = p.MAX_SPEED;
  TUNING.DRAG_K = p.DRAG_K;
}

/** Called once at boot. Phase 6 replaces the arguments with the stored choice. */
export function applyDefaults(): void {
  applySensitivity(DEFAULT_SENSITIVITY);
  applySpeed(DEFAULT_SPEED);
}
