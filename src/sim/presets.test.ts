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
      expect(rates[i].PITCH_RATE).toBeGreaterThan(rates[i - 1].PITCH_RATE);
      expect(rates[i].ROLL_RATE).toBeGreaterThan(rates[i - 1].ROLL_RATE);
      expect(rates[i].TURN_GAIN).toBeGreaterThan(rates[i - 1].TURN_GAIN);
    }
  });

  it('gets faster as the speed setting rises, and keeps min below max', () => {
    const speeds = PRESET_LEVELS.map((l) => SPEED_PRESETS[l]);
    for (const s of speeds) expect(s.MIN_SPEED).toBeLessThan(s.MAX_SPEED);
    for (let i = 1; i < speeds.length; i++) {
      expect(speeds[i].MIN_SPEED).toBeGreaterThan(speeds[i - 1].MIN_SPEED);
      expect(speeds[i].MAX_SPEED).toBeGreaterThan(speeds[i - 1].MAX_SPEED);
    }
  });

  it('leaves the constants that are not player-facing alone', () => {
    const climb = TUNING.CLIMB_GAIN;
    const throttle = TUNING.THROTTLE_K;
    for (const level of PRESET_LEVELS) {
      applySensitivity(level);
      applySpeed(level);
    }
    expect(TUNING.CLIMB_GAIN).toBe(climb);
    expect(TUNING.THROTTLE_K).toBe(throttle);
  });
});
