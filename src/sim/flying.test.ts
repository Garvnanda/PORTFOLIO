import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assist, checkGround, helm, liftOff } from './assist';
import { checkCallout, resetCallouts, type Callout } from './callouts';
import { wind, windAt } from './conditions';
import { groundDrift, stepFlight } from './flightModel';
import { grade } from './grading';
import { APPROACH_DISTANCE, DECK_RADIUS, PADS, padUnder, type Pad } from './pad';
import { applyDefaults } from './presets';
import { clearCourse, engage, planRoute, route, stepRoute, turn } from './route';
import { groundHeight, isWater, raise, roofAt, TOWN, WATER_LEVEL } from './site';
import { flight as f, park, startApproach } from './state';

const STEP = 1 / 60;
const DEG = 180 / Math.PI;

beforeEach(() => applyDefaults());
afterEach(() => {
  wind.x = 0;
});

/** One route from start to skids down, with a look at every step of it. */
function ride(to: Pad, look: () => void = () => {}): number {
  planRoute(f, to);
  engage();
  let steps = 0;
  while (!stepRoute(f, STEP) && steps < 40 / STEP) {
    steps++;
    look();
  }
  return steps * STEP;
}

const PAIRS = PADS.flatMap((_, a) => PADS.map((_, b) => [a, b] as const)).filter(([a, b]) => a !== b);

describe('the autopilot', () => {
  it.each(PAIRS)('flies from pad %i to pad %i in seconds, and stands exactly on it', (a, b) => {
    park(f, PADS[a]);
    const seconds = ride(PADS[b]);
    expect(seconds).toBeGreaterThan(12);
    expect(seconds).toBeLessThan(25);
    expect(f.pos).toEqual({ x: PADS[b].x, y: PADS[b].elevation, z: PADS[b].z });
    expect(Math.cos(f.heading - PADS[b].heading)).toBeCloseTo(1, 6);
    expect(f.onGround).toBe(true);
    expect(f.justTouched).toBe(true);
    expect(route.to).toBeNull();
    const g = grade(f, PADS[b]);
    expect(g.fpm).toBeLessThan(60);
    expect(g.drift).toBeLessThan(0.2);
  });

  it.each(PAIRS)('is smooth from pad %i to pad %i: no jolt, no spin, and the horizon stays put', (a, b) => {
    park(f, PADS[a]);
    let [vs, speed, side, first] = [0, 0, 0, true];
    ride(PADS[b], () => {
      if (!first) {
        // One step's worth of change: 1/60 s of never more than about 1.5 g along the way.
        expect(Math.abs(f.vs - vs)).toBeLessThan(0.3);
        expect(Math.hypot(f.speed - speed, f.latSpeed - side)).toBeLessThan(0.6);
      }
      [vs, speed, side, first] = [f.vs, f.speed, f.latSpeed, false];
      expect((Math.abs(f.heading - f.prevHeading) / STEP) * DEG).toBeLessThan(75);
      expect(Math.abs(f.pitch - f.prevPitch) / STEP).toBeLessThan(0.3);
      expect(Math.abs(f.roll - f.prevRoll) / STEP).toBeLessThan(0.4);
      expect(Math.abs(f.roll)).toBeLessThan(0.3);
      expect(f.pos.y).toBeGreaterThan(-1);
    });
  });

  it.each(PAIRS)('comes in to pad %i to %i forwards, with what is written there ahead of it', (a, b) => {
    park(f, PADS[a]);
    const pad = PADS[b];
    planRoute(f, pad);
    engage();
    while (route.t < route.span - 5) stepRoute(f, STEP);
    const ahead = Math.sin(f.heading) * (pad.x - f.pos.x) + Math.cos(f.heading) * (pad.z - f.pos.z);
    expect(ahead / f.distToPad).toBeGreaterThan(0.9);
  });

  it.each([0, 3, 12, 30])('sets it down from %i m off, at any height and speed', (off) => {
    for (const height of [4, 14, 60]) {
      for (const speed of [0, 8, 20]) {
        startApproach(f, PADS[1], off, height);
        f.heading = 2;
        f.speed = speed;
        const seconds = ride(PADS[1], () => expect(f.pos.y).toBeGreaterThan(PADS[1].elevation - 0.01));
        expect(seconds).toBeLessThan(25);
        expect(f.pos).toEqual({ x: PADS[1].x, y: PADS[1].elevation, z: PADS[1].z });
      }
    }
  });

  it('takes over from any state in the air without a jump', () => {
    startApproach(f, PADS[2], 300);
    f.speed = 45;
    f.latSpeed = 3;
    f.vs = -4;
    const [x, y, z] = [f.pos.x, f.pos.y, f.pos.z];
    planRoute(f, PADS[3]);
    engage();
    stepRoute(f, STEP);
    expect((f.pos.x - x) / STEP).toBeCloseTo(-3, 0);
    expect((f.pos.y - y) / STEP).toBeCloseTo(-4, 0);
    expect((f.pos.z - z) / STEP).toBeCloseTo(45, 0);
    while (!stepRoute(f, STEP)) expect(f.pos.y).toBeGreaterThan(8 * Number(f.distToPad > DECK_RADIUS));
    expect(padUnder(f.pos.x, f.pos.z)).toBe(3);
  });
});

/**
 * A deliberately crude pilot: every input is -1, 0 or 1, because that is what a keyboard
 * gives you, and what needs finer input than that is something nobody can fly.
 */
function fly(pad: Pad): void {
  const height = f.pos.y - pad.elevation;
  const want = f.distToPad > 120 ? 24 : f.distToPad > 40 ? 9 : f.distToPad > 4 ? 2.5 : 0;
  f.inPitch = f.speed < want - 1 ? -1 : f.speed > want + 1 ? 1 : 0;
  const sink = f.distToPad > 4 ? (height > 25 ? -2 : 0) : height > 5 ? -2 : -0.5;
  f.inThrottle = f.vs < sink ? 1 : f.vs > sink + 0.15 ? -1 : 0;
}

const hands = (pitch: number, roll: number, lift: number) => {
  f.inPitch = pitch;
  f.inRoll = roll;
  f.inThrottle = lift;
};
function step(pad: Pad): void {
  helm(f);
  stepFlight(f, STEP);
  assist(f, pad, STEP);
  checkGround(f);
}

describe('flying by hand', () => {
  it.each(PAIRS)('gets there with one key at a time and following the arrows, from pad %i to pad %i', (a, b) => {
    const pad = PADS[b];
    park(f, PADS[a]);
    let steps = 0;
    while (steps < 90 / STEP && !(steps > 3 / STEP && f.onGround)) {
      // A third of a second late with everything, like somebody who has never done it.
      if (steps % 20 === 0) {
        const off = turn(f.heading, Math.atan2(pad.x - f.pos.x, pad.z - f.pos.z));
        const far = Math.hypot(pad.x - f.pos.x, pad.z - f.pos.z);
        if ((f.onGround || f.pos.y < pad.elevation + 18) && far > 20) hands(0, 0, 1);
        else if (far > 7 && Math.abs(off) > 0.2) hands(far < 60 && f.speed > 8 ? 1 : 0, off > 0 ? -1 : 1, 0);
        else if (far < 9) hands(f.speed > 1.5 ? 1 : 0, 0, -1);
        else hands(f.speed > 4 + far * 0.2 ? 1 : -1, 0, 0);
      }
      step(pad);
      steps++;
    }
    expect(padUnder(f.pos.x, f.pos.z)).toBe(b);
    expect(steps * STEP).toBeLessThan(80);
    // Facing the board, or landing there was for nothing.
    expect(Math.abs(grade(f, pad).headingError)).toBeLessThan(0.15);
  });

  it('never goes anywhere by itself: with hands off it hovers, wherever that is', () => {
    for (const [off, height] of [[300, 60], [120, 20], [24, 14], [6, 5]]) {
      startApproach(f, PADS[2], off, height);
      planRoute(f, PADS[2]);
      f.heading = 0.4;
      f.speed = f.vs = 0;
      const { x, y, z } = f.pos;
      hands(0, 0, 0);
      for (let i = 0; i < 10 / STEP; i++) step(PADS[2]);
      expect(Math.hypot(f.pos.x - x, f.pos.y - y, f.pos.z - z), `${off} m off`).toBeLessThan(0.5);
      expect(f.heading).toBe(0.4);
    }
  });

  it('flies past a place, or away from it, at the speed somebody wants to', () => {
    startApproach(f, PADS[2], 150, 25);
    f.speed = 30;
    hands(-1, 0, 0);
    let slowest = 99;
    for (let i = 0; i < 6 / STEP; i++) {
      step(PADS[2]);
      slowest = Math.min(slowest, f.speed);
    }
    expect(slowest).toBeGreaterThan(26);
  });

  it.each([1, 3])('lifts off for whoever asked, stops there, and lets go as soon as they touch the lever, with %i steps to a frame', (steps) => {
    clearCourse();
    park(f, PADS[0]);
    liftOff(true);
    for (let i = 0; i < 14 / STEP; i++) {
      // The controls are read once a frame.
      if (i % steps === 0) hands(0, 0, 0);
      step(PADS[1]);
    }
    expect(f.pos.y - PADS[0].elevation).toBeGreaterThan(12);
    expect(f.pos.y - PADS[0].elevation).toBeLessThan(24);
    expect(Math.abs(f.vs)).toBeLessThan(0.1);
    park(f, PADS[0]);
    liftOff(true);
    hands(0, 0, -1);
    helm(f);
    hands(0, 0, 0);
    helm(f);
    expect(f.inThrottle).toBe(0);
  });

  it.each(PADS.map((p, i) => [i, p] as const))('can be done, start to skids down, on pad %i', (i, pad) => {
    startApproach(f, pad, APPROACH_DISTANCE);
    resetCallouts(f, pad);
    const calls: Callout[] = [];
    let steps = 0;
    while (!f.onGround && steps < 120 / STEP) {
      fly(pad);
      stepFlight(f, STEP);
      assist(f, pad, STEP);
      checkGround(f);
      const c = checkCallout(f, pad);
      if (c) calls.push(c);
      steps++;
    }
    expect(padUnder(f.pos.x, f.pos.z)).toBe(i);
    const g = grade(f, pad);
    expect(g.fpm).toBeLessThan(250);
    expect(g.score).toBeGreaterThan(60);
    expect(calls.toSorted()).toEqual(['fifty', 'one-hundred', 'over-the-pad']);
  });

  it('climbs over what is in front of it, and never ends up inside', () => {
    raise(-300, 500, 40, 40, 60);
    startApproach(f, { x: -300, z: 500, elevation: 0, heading: 0 }, 200, 12);
    f.inPitch = -1;
    f.inThrottle = 0;
    let highest = 0;
    for (let i = 0; i < 25 / STEP; i++) {
      stepFlight(f, STEP);
      assist(f, PADS[0], STEP);
      checkGround(f);
      expect(f.pos.y).toBeGreaterThanOrEqual(groundHeight(f.pos.x, f.pos.z) - 0.01);
      highest = Math.max(highest, f.pos.y);
    }
    expect(highest).toBeGreaterThan(60);
    expect(f.pos.z).toBeGreaterThan(530);
  });

  it('cannot leave town', () => {
    startApproach(f, PADS[0], 100, 100);
    f.heading = Math.PI;
    f.inPitch = -1;
    f.inThrottle = 1;
    for (let i = 0; i < 90 / STEP; i++) {
      stepFlight(f, STEP);
      assist(f, PADS[0], STEP);
    }
    expect(Math.hypot(f.pos.x - TOWN.x, f.pos.z - TOWN.z)).toBeLessThan(TOWN.radius + 90);
    expect(f.pos.y).toBeLessThan(TOWN.ceiling + 12);
  });

  /** Two steps per frame below 60fps: the second must not erase the first's landing. */
  it('keeps the touchdown until somebody has seen it', () => {
    startApproach(f, PADS[0], 0, -0.01);
    checkGround(f);
    checkGround(f);
    expect(f.justTouched).toBe(true);
  });
});

describe('the lie of the land', () => {
  it('has a pad where it says, water round the islands and roofs where they were put', () => {
    PADS.forEach((p, i) => {
      expect(padUnder(p.x, p.z)).toBe(i);
      expect(groundHeight(p.x + 3, p.z)).toBe(p.elevation);
    });
    expect(isWater(50, 0)).toBe(true);
    expect(isWater(20, 576)).toBe(false);
    expect(groundHeight(0, 288)).toBe(WATER_LEVEL);
    raise(400, 0, 20, 20, 33);
    expect(groundHeight(400, 0)).toBe(33);
    expect(groundHeight(430, 0)).toBe(0);
  });
});

describe('wind', () => {
  it('carries a hovering aircraft and is counted as drift', () => {
    startApproach(f, PADS[0], 500, 80);
    f.speed = 0;
    wind.x = 1.6;
    const { x } = f.pos;
    for (let i = 0; i < 60; i++) stepFlight(f, STEP);
    expect(f.pos.x - x).toBeCloseTo(1.6, 1);
    expect(groundDrift(f)).toBeCloseTo(1.6, 1);
  });

  it('dies off near the ground, below what grading forgives', () => {
    wind.x = 1.6;
    expect(windAt(0)).toBeLessThan(1);
    expect(windAt(100)).toBeCloseTo(1.6, 6);
  });
});

describe('with something in the way', () => {
  // Last, because what is put up stays up for the rest of the file.
  it('goes over a tower that stands in the way', () => {
    raise(130, 160, 30, 30, 120);
    park(f, PADS[0]);
    let least = Infinity;
    ride(PADS[1], () => {
      const roof = roofAt(f.pos.x, f.pos.z);
      if (roof > 0) least = Math.min(least, f.pos.y - roof);
    });
    expect(least).toBeGreaterThan(10);
  });
});
