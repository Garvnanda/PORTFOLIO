import { beforeEach, describe, expect, it } from 'vitest';
import { advance, resetLoop } from './loop';

const STEP = 1 / 60;

describe('advance', () => {
  beforeEach(() => resetLoop());

  it('runs exactly one step per 1/60s', () => {
    let steps = 0;
    advance(STEP, () => steps++);
    expect(steps).toBe(1);
  });

  it('banks leftover time instead of dropping it', () => {
    let steps = 0;
    const tick = () => steps++;
    // Three frames of 10ms is 30ms — one full step, with 13.3ms carried over.
    advance(0.01, tick);
    advance(0.01, tick);
    advance(0.01, tick);
    expect(steps).toBe(1);
    advance(0.01, tick);
    expect(steps).toBe(2);
  });

  it('clamps a huge delta so a tab-away cannot teleport the aircraft', () => {
    let steps = 0;
    advance(30, () => steps++);
    // 0.05s of catch-up, not 30s.
    expect(steps).toBe(3);
  });

  it('returns an alpha in [0, 1) for render interpolation', () => {
    const alpha = advance(STEP * 1.5, () => {});
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThan(1);
    expect(alpha).toBeCloseTo(0.5, 6);
  });

  it('drops banked time on reset', () => {
    let steps = 0;
    advance(0.01, () => steps++);
    resetLoop();
    advance(0.01, () => steps++);
    expect(steps).toBe(0);
  });
});
