import { beforeEach, describe, expect, it } from 'vitest';
import { applyDrag, leanTo, look, lookAhead, resetLook, stepLean, stepSeatLook } from './look';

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

describe('stepSeatLook', () => {
  it('holds a glance for two seconds, then eases back to the nose', () => {
    applyDrag(-100, 0);
    const glance = look.yaw;
    for (let i = 0; i < 100; i++) stepSeatLook(1 / 60, true);
    expect(look.yaw).toBe(glance);
    for (let i = 0; i < 240; i++) stepSeatLook(1 / 60, true);
    expect(Math.abs(look.yaw)).toBeLessThan(0.01);
  });

  it('clamps tighter than the orbit view and stays put when told to', () => {
    applyDrag(100_000, 0);
    for (let i = 0; i < 600; i++) stepSeatLook(1 / 60, false);
    expect(look.yaw).toBeCloseTo(-70 * DEG, 6);
  });
});

describe('leaning in', () => {
  const settle = () => {
    for (let i = 0; i < 200; i++) stepLean(1 / 60);
  };

  it('goes to a screen, stays, and comes back out on a second click', () => {
    leanTo(-0.4, -0.1, 0.3);
    settle();
    for (let i = 0; i < 600; i++) stepSeatLook(1 / 60, true);
    expect([look.yaw, look.pitch, look.zoom].map((v) => +v.toFixed(3))).toEqual([-0.4, -0.1, 0.3]);
    leanTo(-0.4, -0.1, 0.27); // the same screen, asked for through the wider lens of a faster aircraft
    settle();
    expect(look).toEqual({ yaw: expect.closeTo(0, 2), pitch: expect.closeTo(0, 2), zoom: 1 });
  });

  it('comes all the way back from far down, where the lens has hardly moved', () => {
    leanTo(-0.2, -0.8, 0.95);
    settle();
    lookAhead();
    settle();
    expect(look).toEqual({ yaw: expect.closeTo(0, 2), pitch: expect.closeTo(0, 2), zoom: 1 });
  });

  it('goes straight from one screen to another', () => {
    leanTo(-0.4, -0.1, 0.3);
    settle();
    leanTo(0.2, -0.3, 0.4);
    settle();
    expect(look.zoom).toBeCloseTo(0.4, 3);
  });

  it('is let go of by a drag, and by looking ahead', () => {
    leanTo(-0.4, -0.1, 0.3);
    applyDrag(10, 0);
    const { yaw } = look;
    settle();
    expect(look.yaw).toBe(yaw);
    lookAhead();
    settle();
    expect(look.zoom).toBe(1);
  });
});
