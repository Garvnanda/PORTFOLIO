import { afterEach, describe, expect, it } from 'vitest';
import { TUNING } from './flightModel';
import {
  applyDefaults,
  applySensitivity,
  applySpeed,
  PRESET_LEVELS,
  SENSITIVITY_PRESETS,
  SPEED_PRESETS,
} from './presets';

afterEach(() => applyDefaults());

describe('presets', () => {
  /**
   * The declared defaults in flightModel.ts and the medium preset are two
   * copies of the same numbers. This is the test that stops them drifting apart
   * and leaving the game booting into a state no preset can reproduce.
   */
  it('medium matches the constants declared in flightModel', () => {
    const declared = { ...TUNING };
    applySensitivity('medium');
    applySpeed('medium');
    expect(TUNING).toEqual(declared);
  });

  it('applies every level without leaving a constant undefined', () => {
    for (const level of PRESET_LEVELS) {
      applySensitivity(level);
      applySpeed(level);
      for (const [key, value] of Object.entries(TUNING)) {
        expect(value, key).toBeTypeOf('number');
        expect(Number.isFinite(value), key).toBe(true);
      }
    }
  });

  it('gets more responsive as sensitivity rises', () => {
    const rates = PRESET_LEVELS.map((l) => SENSITIVITY_PRESETS[l]);
    for (let i = 1; i < rates.length; i++) {
      expect(rates[i].CYCLIC_RATE).toBeGreaterThan(rates[i - 1].CYCLIC_RATE);
      expect(rates[i].BANK_RATE).toBeGreaterThan(rates[i - 1].BANK_RATE);
      expect(rates[i].TURN_GAIN).toBeGreaterThan(rates[i - 1].TURN_GAIN);
    }
  });

  it('gets faster as the speed setting rises', () => {
    const speeds = PRESET_LEVELS.map((l) => SPEED_PRESETS[l]);
    for (let i = 1; i < speeds.length; i++) {
      expect(speeds[i].MAX_SPEED).toBeGreaterThan(speeds[i - 1].MAX_SPEED);
    }
  });

  /**
   * There is no MIN_SPEED to keep below MAX any more, and that is the point: a
   * helicopter's floor is a hover at every setting. What has to hold instead is
   * that a faster setting sheds speed at least as readily, or the approach runs
   * away from the player at exactly the setting they are least ready for it.
   */
  it('does not make a faster aircraft harder to slow down', () => {
    const speeds = PRESET_LEVELS.map((l) => SPEED_PRESETS[l]);
    for (const s of speeds) expect(s.DRAG_K).toBeGreaterThan(0);
    for (let i = 1; i < speeds.length; i++) {
      expect(speeds[i].DRAG_K).toBeLessThanOrEqual(speeds[i - 1].DRAG_K);
    }
  });

  it('leaves the constants that are not player-facing alone', () => {
    const collective = TUNING.COLLECTIVE_K;
    const lag = TUNING.COLLECTIVE_LAG;
    for (const level of PRESET_LEVELS) {
      applySensitivity(level);
      applySpeed(level);
    }
    expect(TUNING.COLLECTIVE_K).toBe(collective);
    expect(TUNING.COLLECTIVE_LAG).toBe(lag);
  });
});
