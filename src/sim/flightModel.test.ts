import { describe, expect, it } from 'vitest';
import { clamp, damp, stepFlight, TUNING } from './flightModel';
import { PAD } from './pad';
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

/**
 * The arcade control scheme, 2026-08-17. Each of these fails against the
 * cyclic/collective model that shipped one day earlier — that model hovered
 * and climbed independently of pitch, which was real progress, but banking to
 * turn and pitching to change speed still *read* as an airplane. These keys
 * command velocity directly instead: nothing here is an attitude.
 */
describe('stepFlight — arcade controls', () => {
  it('cruises forward with no input at all — the auto-flight the owner asked to keep', () => {
    const f = fresh();
    const before = f.pos.z;
    fly(f, 3);
    expect(f.speed).toBeCloseTo(TUNING.CRUISE_SPEED, 0);
    expect(f.pos.z).toBeGreaterThan(before + 3 * TUNING.CRUISE_SPEED * 0.8);
  });

  it('Shift accelerates past cruise, toward MAX_SPEED', () => {
    const f = fresh();
    f.inSpeed = 1;
    fly(f, 10);
    expect(f.speed).toBeGreaterThan(TUNING.CRUISE_SPEED);
    expect(f.speed).toBeCloseTo(TUNING.MAX_SPEED, 0);
  });

  it('Ctrl decelerates toward a stop, not just back to cruise', () => {
    const f = fresh();
    f.inSpeed = -1;
    fly(f, 10);
    expect(f.speed).toBeCloseTo(0, 0);
  });

  it('never goes negative — this model has no reverse', () => {
    const f = fresh();
    f.inSpeed = -1;
    fly(f, 30);
    expect(f.speed).toBeGreaterThanOrEqual(0);
  });

  it('Up climbs and Down descends, independent of forward speed', () => {
    const up = fresh();
    up.inAltitude = 1;
    const startUp = up.pos.y;
    fly(up, 3);
    expect(up.pos.y).toBeGreaterThan(startUp);
    expect(up.vs).toBeCloseTo(TUNING.VS_MAX, 0);

    const down = fresh();
    down.inAltitude = -1;
    const startDown = down.pos.y;
    fly(down, 3);
    expect(down.pos.y).toBeLessThan(startDown);
  });

  it('releasing Up/Down holds the current altitude, it does not snap level', () => {
    const f = fresh();
    f.inAltitude = 1;
    fly(f, 3);
    f.inAltitude = 0;
    fly(f, 5);
    expect(Math.abs(f.vs)).toBeLessThan(0.05);
  });

  /**
   * The exact complaint: "still rotating and moving like an airplane". Left
   * and right have to be a pure sideways translation — heading must not move
   * by a single radian, at any speed, ever.
   */
  it('Left/Right translate sideways without turning the aircraft at all', () => {
    const f = fresh();
    const heading = f.heading;
    f.inLateral = 1; // Right
    fly(f, 4);
    expect(f.heading).toBe(heading);
    expect(f.latSpeed).toBeGreaterThan(1);
    // The pilot's right is -X. See pad.ts.
    expect(f.pos.x).toBeLessThan(-1);
  });

  it('Left is the mirror of Right', () => {
    const f = fresh();
    f.inLateral = -1;
    fly(f, 4);
    expect(f.pos.x).toBeGreaterThan(1);
  });

  it('never has a pitch or roll attitude to speak of — there is no such field', () => {
    const f = fresh();
    expect('pitch' in f).toBe(false);
    expect('roll' in f).toBe(false);
  });

  it('lifts off again when Up is pressed on the ground', () => {
    const f = fresh();
    f.onGround = true;
    f.pos.y = PAD.elevation;
    fly(f, 1);
    expect(f.onGround).toBe(true);

    f.inAltitude = 1;
    fly(f, 3);
    expect(f.onGround).toBe(false);
    expect(f.pos.y).toBeGreaterThan(PAD.elevation);
  });
});

describe('stepFlight — the rotor', () => {
  it('starts already spinning — the briefing shows the aircraft mid-flight', () => {
    const f = fresh();
    expect(f.rotorSpeed).toBeCloseTo(1, 6);
  });

  it('winds down slowly after landing, rather than stopping instantly', () => {
    const f = fresh();
    f.onGround = true;
    f.pos.y = PAD.elevation;
    // One physics step in, it must not already be at zero — "slowly" is the
    // entire ask, and an instant drop is the bug being fixed.
    stepFlight(f, STEP);
    expect(f.rotorSpeed).toBeGreaterThan(0.9);

    fly(f, 15);
    expect(f.rotorSpeed).toBeCloseTo(0, 1);
  });

  it('spins back up promptly on lifting off again', () => {
    const f = fresh();
    f.onGround = true;
    f.pos.y = PAD.elevation;
    fly(f, 8); // let it wind down first
    expect(f.rotorSpeed).toBeLessThan(0.1);

    f.inAltitude = 1;
    fly(f, 2);
    expect(f.rotorSpeed).toBeGreaterThan(0.9);
  });

  it('stays at full speed for the whole time the aircraft is airborne', () => {
    const f = fresh();
    fly(f, 5);
    expect(f.rotorSpeed).toBeCloseTo(1, 6);
  });
});

describe('stepFlight — carried over from every version before this one', () => {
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
