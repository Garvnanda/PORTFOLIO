import { beforeEach, describe, expect, it } from 'vitest';
import { applyDrag, look, resetLook } from './look';

const DEG = Math.PI / 180;

beforeEach(() => resetLook());

describe('applyDrag', () => {
  it('drags right to look right, which is a negative yaw', () => {
    // The camera's Y rotation runs the opposite way to screen x. Getting this
    // backwards is invisible in a type checker and obvious the moment anyone
    // flies it, so it is pinned here.
    applyDrag(100, 0);
    expect(look.yaw).toBeLessThan(0);
  });

  it('drags up to look up, which is a positive pitch', () => {
    applyDrag(0, -100);
    expect(look.pitch).toBeGreaterThan(0);
  });

  it('accumulates across a drag rather than snapping to the last delta', () => {
    applyDrag(50, 0);
    const half = look.yaw;
    applyDrag(50, 0);
    expect(look.yaw).toBeCloseTo(half * 2, 6);
  });

  it('clamps yaw short of straight behind', () => {
    applyDrag(-100_000, 0);
    expect(look.yaw).toBeCloseTo(110 * DEG, 6);
    applyDrag(200_000, 0);
    expect(look.yaw).toBeCloseTo(-110 * DEG, 6);
  });

  it('clamps pitch short of vertical, where a YXZ camera gimbal-locks', () => {
    applyDrag(0, -100_000);
    expect(look.pitch).toBeCloseTo(55 * DEG, 6);
    applyDrag(0, 200_000);
    expect(look.pitch).toBeCloseTo(-55 * DEG, 6);
  });
});

describe('resetLook', () => {
  it('returns to looking straight ahead', () => {
    applyDrag(-300, 120);
    expect(look.yaw).not.toBe(0);
    expect(look.pitch).not.toBe(0);

    resetLook();

    expect(look.yaw).toBe(0);
    expect(look.pitch).toBe(0);
  });
});
