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

  it('answers the keys more eagerly as sensitivity rises', () => {
    const rates = PRESET_LEVELS.map((l) => SENSITIVITY_PRESETS[l]);
    for (let i = 1; i < rates.length; i++) {
      expect(rates[i].SPEED_RATE).toBeGreaterThan(rates[i - 1].SPEED_RATE);
      expect(rates[i].VS_RATE).toBeGreaterThan(rates[i - 1].VS_RATE);
      expect(rates[i].LAT_RATE).toBeGreaterThan(rates[i - 1].LAT_RATE);
    }
  });

  it('gets faster, both cruise and max, as the speed setting rises', () => {
    const speeds = PRESET_LEVELS.map((l) => SPEED_PRESETS[l]);
    for (const s of speeds) expect(s.CRUISE_SPEED).toBeLessThan(s.MAX_SPEED);
    for (let i = 1; i < speeds.length; i++) {
      expect(speeds[i].CRUISE_SPEED).toBeGreaterThan(speeds[i - 1].CRUISE_SPEED);
      expect(speeds[i].MAX_SPEED).toBeGreaterThan(speeds[i - 1].MAX_SPEED);
    }
  });

  it('leaves the constants that are not player-facing alone', () => {
    const vsMax = TUNING.VS_MAX;
    const latMax = TUNING.LAT_MAX;
    for (const level of PRESET_LEVELS) {
      applySensitivity(level);
      applySpeed(level);
    }
    expect(TUNING.VS_MAX).toBe(vsMax);
    expect(TUNING.LAT_MAX).toBe(latMax);
  });
});
