import { describe, expect, it } from 'vitest';
import {
  clamp,
  damp,
  MAX_BANK,
  MAX_CYCLIC,
  stepFlight,
  TUNING,
  turnAuthority,
} from './flightModel';
import { PADS } from './pad';
import { flight, startApproach, type Flight } from './state';

const PAD = PADS[0];

const STEP = 1 / 60;

/** A fresh aircraft on a stabilised approach. Mutates the singleton — it is the only one. */
function fresh(): Flight {
  startApproach(flight, PAD, 600);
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

/**
 * These are the tests that say "helicopter" rather than "aeroplane". Each one
 * fails on the fixed-wing model that used to live here.
 */
describe('stepFlight — the rotary behaviours', () => {
  it('comes to a hover when the cyclic is released, instead of stalling', () => {
    const f = fresh();
    expect(f.speed).toBeGreaterThan(20);
    fly(f, 20);
    expect(f.speed).toBeCloseTo(0, 1);
  });

  it('holds its altitude in the hover — no speed means no sink', () => {
    const f = fresh();
    fly(f, 20);
    const settled = f.pos.y;
    fly(f, 10);
    expect(f.pos.y).toBeCloseTo(settled, 6);
    expect(f.vs).toBeCloseTo(0, 6);
  });

  it('accelerates with the nose down and backs up with it up', () => {
    const forward = fresh();
    forward.inPitch = -1; // W — stick forward, nose down
    fly(forward, 15);
    expect(forward.pitch).toBeLessThan(0);
    expect(forward.speed).toBeGreaterThan(TUNING.MAX_SPEED * 0.9);

    const back = fresh();
    back.inPitch = 1; // S — nose up
    fly(back, 20);
    expect(back.speed).toBeLessThan(0);
  });

  /**
   * The single biggest change from the fixed-wing model. There, the only way to
   * arrest a descent was to raise the nose, which also bled the speed holding
   * the aircraft up. Here the two are separate controls, and a pad landing is
   * impossible without that.
   */
  it('climbs and descends on the collective alone, at any speed', () => {
    const hovering = fresh();
    fly(hovering, 20); // stop first
    expect(hovering.speed).toBeCloseTo(0, 1);

    const before = hovering.pos.y;
    hovering.inThrottle = 1;
    fly(hovering, 4);
    expect(hovering.pos.y).toBeGreaterThan(before);
    expect(hovering.speed).toBeCloseTo(0, 1); // and it did not start moving
  });

  it('leaves vertical speed alone when only the cyclic moves', () => {
    const f = fresh();
    f.inPitch = -1;
    fly(f, 6);
    expect(f.speed).toBeGreaterThan(10);
    expect(f.vs).toBeCloseTo(0, 6);
  });

  /** A and D turn it at any speed. In the hover that is the pedals: nearly flat, and on the spot. */
  it('turns on the spot in the hover, without tipping or sliding', () => {
    const f = fresh();
    fly(f, 20); // hover
    const { heading } = f;
    const { x, z } = f.pos;
    f.inRoll = 1; // right, which is a heading that goes down
    fly(f, 2);
    expect(f.heading).toBeLessThan(heading - 1);
    expect(Math.abs(f.roll)).toBeLessThan(0.1);
    expect(Math.hypot(f.pos.x - x, f.pos.z - z)).toBeLessThan(0.5);
  });

  it('stops hard with S and drifts to a stop without it', () => {
    const stopping = (inPitch: number): number => {
      const f = fresh();
      f.speed = 40;
      f.inPitch = inPitch;
      let steps = 0;
      while (f.speed > 2 && steps++ < 600) stepFlight(f, STEP);
      return steps * STEP;
    };
    expect(stopping(1)).toBeLessThan(4);
    expect(stopping(0)).toBeGreaterThan(stopping(1) + 1);
  });

  it('cannot be flown into the ground hard, however long Q is held', () => {
    const f = fresh();
    startApproach(f, PAD, 0, 80);
    f.speed = 0;
    f.inThrottle = -1;
    while (f.pos.y > PAD.elevation) stepFlight(f, STEP);
    expect(f.vs).toBeGreaterThan(-1.5);
  });

  it('turns rather than slides when banked at speed', () => {
    const f = fresh();
    f.inPitch = -1;
    fly(f, 8); // get moving
    const heading = f.heading;
    f.inRoll = 1;
    fly(f, 4);
    expect(f.heading).toBeLessThan(heading - 0.05);
  });

  it('lifts off again when the collective comes up on the ground', () => {
    const f = fresh();
    f.onGround = true;
    f.pos.x = PAD.x;
    f.pos.z = PAD.z;
    f.pos.y = PAD.elevation;
    fly(f, 1);
    expect(f.onGround).toBe(true);

    f.inThrottle = 1;
    fly(f, 3);
    expect(f.onGround).toBe(false);
    expect(f.pos.y).toBeGreaterThan(PAD.elevation);
  });
});

describe('stepFlight — carried over from the fixed-wing model', () => {
  it('holds heading and track with no input', () => {
    const f = fresh();
    fly(f, 10);
    expect(f.heading).toBeCloseTo(0, 6);
    expect(f.pos.x).toBeCloseTo(0, 6);
  });

  it('flies toward the pad, not away from it', () => {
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
  it("turns toward the pilot's right (-X) when banked right", () => {
    const f = fresh();
    f.inPitch = -1; // keep it moving, so bank turns rather than slides
    f.inRoll = 1;
    fly(f, 4);
    expect(f.roll).toBeGreaterThan(0);
    expect(f.pos.x).toBeLessThan(0);
  });

  it("turns toward the pilot's left (+X) when banked left", () => {
    const f = fresh();
    f.inPitch = -1;
    f.inRoll = -1;
    fly(f, 4);
    expect(f.pos.x).toBeGreaterThan(0);
  });

  it('never exceeds the attitude limits', () => {
    const f = fresh();
    f.inPitch = 1;
    f.inRoll = 1;
    fly(f, 30);
    expect(Math.abs(f.pitch)).toBeLessThanOrEqual(MAX_CYCLIC + 1e-9);
    expect(Math.abs(f.roll)).toBeLessThanOrEqual(MAX_BANK + 1e-9);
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

  it('tops out at MAX_SPEED however long the cyclic is held', () => {
    const f = fresh();
    f.inPitch = -1;
    fly(f, 60);
    expect(f.speed).toBeLessThanOrEqual(TUNING.MAX_SPEED + 0.5);
    expect(f.speed).toBeGreaterThan(TUNING.MAX_SPEED - 1);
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
    f.pos.x = 500; // beside the pad, so the surface is the field at y = 0
    f.pos.z = 500;
    f.pos.y = 0;
    const before = f.speed;
    fly(f, 5);
    expect(f.speed).toBeLessThan(before);
    expect(f.pos.y).toBe(0);
    expect(f.vs).toBe(0);
  });
});

describe('turnAuthority', () => {
  it('is zero in the hover and full at speed', () => {
    expect(turnAuthority(0)).toBe(0);
    expect(turnAuthority(50)).toBe(1);
    expect(turnAuthority(-50)).toBe(1); // backing up still steers
  });
});
