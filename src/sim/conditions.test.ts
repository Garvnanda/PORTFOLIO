import { afterEach, describe, expect, it } from 'vitest';
import { correct } from './approach';
import { autopilot } from './autopilot';
import { checkCallout, resetCallouts, type Callout } from './callouts';
import { PAD_CONDITIONS, wind, windAt, windFor } from './conditions';
import { cruise, cruiseDone, startCruise, stepCruise } from './cruise';
import { groundDrift, stepFlight } from './flightModel';
import { grade, type Grade } from './grading';
import { checkGround } from './ground';
import { PAD, START_DISTANCE } from './pad';
import { applyDefaults } from './presets';
import { flight, resetFlight } from './state';

const STEP = 1 / 60;

afterEach(() => {
  wind.x = 0;
});

/** Flies the autopilot from the start; the mobile build has nothing else to rely on. */
function ride(): { g: Grade; seconds: number; calls: Callout[] } {
  applyDefaults();
  resetFlight(flight);
  resetCallouts(flight);
  const calls: Callout[] = [];
  let steps = 0;
  while (!flight.onGround && steps < 200 / STEP) {
    autopilot(flight, PAD);
    stepFlight(flight, STEP);
    correct(flight, PAD, STEP);
    checkGround(flight);
    const c = checkCallout(flight);
    if (c) calls.push(c);
    steps++;
  }
  return { g: grade(flight, PAD), seconds: steps * STEP, calls };
}

describe('the ride', () => {
  it.each(PAD_CONDITIONS.map((c, i) => [i + 1, c.wind]))('lands itself on pad %i (wind %f)', (_n, w) => {
    wind.x = w;
    const { g, seconds, calls } = ride();
    expect(flight.onGround).toBe(true);
    expect(g.onPad).toBe(true);
    expect(g.score).toBeGreaterThan(75);
    expect(seconds).toBeLessThan(90); // from the full 1400m; phones start the first one at 900m
    expect(calls).toEqual(['five-hundred', 'over-the-pad', 'one-hundred', 'fifty'].sort(byOrder(calls)));
    expect(new Set(calls).size).toBe(4);
  });
});

/** The pad may be reached just before or after 100ft; only "each once" matters. */
function byOrder(calls: Callout[]) {
  return (a: string, b: string) => calls.indexOf(a as Callout) - calls.indexOf(b as Callout);
}

describe('wind', () => {
  it('carries a hovering aircraft and is counted as drift', () => {
    resetFlight(flight, 500);
    flight.speed = 0;
    wind.x = 1.6;
    const x = flight.pos.x;
    for (let i = 0; i < 60; i++) stepFlight(flight, STEP);
    expect(flight.pos.x - x).toBeCloseTo(1.6, 1);
    expect(groundDrift(flight)).toBeCloseTo(1.6, 1);
  });

  it('dies off near the ground, below what grading forgives', () => {
    wind.x = 1.6;
    expect(windAt(0)).toBeLessThan(1);
    expect(windAt(100)).toBeCloseTo(1.6, 6);
  });

  it('cannot carry a hands-off aircraft out of the funnel for good', () => {
    resetFlight(flight, 100);
    flight.speed = 0;
    wind.x = 1.6;
    for (let i = 0; i < 180 / STEP; i++) {
      stepFlight(flight, STEP);
      correct(flight, PAD, STEP);
    }
    expect(Math.abs(flight.pos.x)).toBeLessThan(60);
  });

  it('yields to the choice made on the board', () => {
    expect(windFor(3, 'forecast')).toBeGreaterThan(0);
    expect(windFor(3, 'clear')).toBe(0);
    expect(windFor(0, 'crosswind')).toBeGreaterThan(0);
  });
});

describe('cruise', () => {
  it('only moves the aircraft while the cloud is solid, and hands back a flyable approach', () => {
    applyDefaults();
    resetFlight(flight, 0);
    flight.pos.y = PAD.elevation;
    flight.onGround = true;
    flight.speed = 0;
    startCruise();
    let lowest = Infinity;
    while (!cruiseDone()) {
      const z = flight.pos.z;
      const mix = cruise.mix;
      stepCruise(flight, STEP);
      if (Math.abs(flight.pos.z - z) > 5) expect(cruise.haze).toBe(1);
      if (cruise.mix !== mix) expect(cruise.haze).toBe(1);
      lowest = Math.min(lowest, flight.pos.y);
    }
    expect(lowest).toBeGreaterThanOrEqual(PAD.elevation);
    expect(cruise.haze).toBeLessThan(0.02);
    expect(flight.funnelDev).toBeLessThan(0.5);
    expect(Math.abs(flight.distToPad - START_DISTANCE)).toBeLessThan(80);
  });
});

describe('touchdown flag', () => {
  /** Two steps per frame below 60fps: the second must not erase the first's landing. */
  it('survives until it is consumed', () => {
    resetFlight(flight, 0);
    flight.pos.y = PAD.elevation - 0.01;
    checkGround(flight);
    checkGround(flight);
    expect(flight.justTouched).toBe(true);
  });
});
