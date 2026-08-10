import { describe, expect, it } from 'vitest';
import { clamp, damp, MAX_PITCH, stepFlight, TUNING } from './flightModel';
import { flight, resetFlight, type Flight } from './state';

const STEP = 1 / 60;

/** A fresh aircraft on a stabilised approach. Mutates the singleton — it is the only one. */
function fresh(): Flight {
  resetFlight(flight);
  return flight;
}

function fly(f: Flight, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / STEP); i++) stepFlight(f, STEP);
}

describe('damp', () => {
  it('closes on the target without overshooting', () => {
    let v = 0;
    for (let i = 0; i < 600; i++) v = damp(v, 10, 3, STEP);
    expect(v).toBeGreaterThan(9.99);
    expect(v).toBeLessThanOrEqual(10);
  });

  it('is frame-rate independent', () => {
    let slow = 0;
    for (let i = 0; i < 30; i++) slow = damp(slow, 1, 2, 1 / 30);
    let fast = 0;
    for (let i = 0; i < 240; i++) fast = damp(fast, 1, 2, 1 / 240);
    // Same simulated second, two very different step sizes.
    expect(Math.abs(slow - fast)).toBeLessThan(1e-6);
  });
});

describe('clamp', () => {
  it('bounds both ends and passes the middle through', () => {
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(0.5, 0, 1)).toBe(0.5);
  });
});

describe('stepFlight', () => {
  it('holds heading and stays on the centreline with no input', () => {
    const f = fresh();
    fly(f, 10);
    expect(f.heading).toBeCloseTo(0, 6);
    expect(f.pos.x).toBeCloseTo(0, 6);
  });

  it('flies toward the runway, not away from it', () => {
    const f = fresh();
    const before = f.pos.z;
    fly(f, 5);
    expect(f.pos.z).toBeGreaterThan(before);
  });

  /**
   * The sign that would quietly ruin the whole thing. D banks right; facing +Z
   * in a right-handed world, the pilot's right is -X. If this ever flips, the
   * aircraft turns away from every input and no amount of tuning saves it.
   */
  it('turns toward the pilot\'s right (-X) when banked right', () => {
    const f = fresh();
    f.inRoll = 1;
    fly(f, 4);
    expect(f.roll).toBeGreaterThan(0);
    expect(f.pos.x).toBeLessThan(0);
  });

  it('turns toward the pilot\'s left (+X) when banked left', () => {
    const f = fresh();
    f.inRoll = -1;
    fly(f, 4);
    expect(f.pos.x).toBeGreaterThan(0);
  });

  it('climbs with the nose up and descends with the nose down', () => {
    const up = fresh();
    up.inPitch = 1;
    const startUp = up.pos.y;
    fly(up, 5);
    expect(up.pos.y).toBeGreaterThan(startUp);
    expect(up.vs).toBeGreaterThan(0);

    const down = fresh();
    down.inPitch = -1;
    const startDown = down.pos.y;
    fly(down, 5);
    expect(down.pos.y).toBeLessThan(startDown);
  });

  it('never exceeds the attitude limits', () => {
    const f = fresh();
    f.inPitch = 1;
    f.inRoll = 1;
    fly(f, 30);
    expect(Math.abs(f.pitch)).toBeLessThanOrEqual(MAX_PITCH + 1e-9);
  });

  it('settles smoothly to level when the controls are released', () => {
    const f = fresh();
    f.inRoll = 1;
    fly(f, 3);
    expect(Math.abs(f.roll)).toBeGreaterThan(0.1);
    f.inRoll = 0;
    fly(f, 4);
    expect(Math.abs(f.roll)).toBeLessThan(0.01);
  });

  it('holds speed between the throttle limits', () => {
    const idle = fresh();
    idle.inThrottle = -1;
    fly(idle, 30);
    expect(idle.speed).toBeGreaterThanOrEqual(TUNING.MIN_SPEED - 0.5);
    expect(idle.speed).toBeLessThan(TUNING.MIN_SPEED + 1);

    const full = fresh();
    full.inThrottle = 1;
    fly(full, 30);
    expect(full.speed).toBeLessThanOrEqual(TUNING.MAX_SPEED + 0.5);
    expect(full.speed).toBeGreaterThan(TUNING.MAX_SPEED - 1);
  });

  it('records the previous step so the renderer can interpolate', () => {
    const f = fresh();
    fly(f, 1);
    const prevZ = f.pos.z;
    stepFlight(f, STEP);
    expect(f.prevPos.z).toBeCloseTo(prevZ, 9);
    expect(f.pos.z).toBeGreaterThan(f.prevPos.z);
  });

  it('bleeds speed and stays on the surface once on the ground', () => {
    const f = fresh();
    f.onGround = true;
    f.pos.y = 0;
    const before = f.speed;
    fly(f, 5);
    expect(f.speed).toBeLessThan(before);
    expect(f.pos.y).toBe(0);
    expect(f.vs).toBe(0);
  });
});
