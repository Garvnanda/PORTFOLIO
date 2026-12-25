import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assist, checkGround, helm, liftOff } from './assist';
import { checkCallout, resetCallouts, type Callout } from './callouts';
import { coach, type Cue } from './coach';
import { wind, windAt } from './conditions';
import { groundDrift, stepFlight } from './flightModel';
import { grade } from './grading';
import { APPROACH_DISTANCE, DECK_RADIUS, PADS, padUnder, type Pad } from './pad';
import { applyDefaults } from './presets';
import { clearCourse, engage, MOST_GATES, planRoute, route, stepRoute, throughGate } from './route';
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

  it.each(PAIRS)('puts rings on the way from pad %i to pad %i, and goes through every one', (a, b) => {
    park(f, PADS[a]);
    const order: number[] = [];
    const total = (planRoute(f, PADS[b]), route.count);
    expect(total).toBeGreaterThanOrEqual(3);
    expect(total).toBeLessThanOrEqual(MOST_GATES);
    engage();
    for (let there = false; !there; ) {
      there = stepRoute(f, STEP);
      const caught = throughGate(f);
      if (caught >= 0) order.push(caught);
    }
    expect(order).toEqual(Array.from({ length: total }, (_, i) => i));
  });

  it('puts up no more rings than there are things to show, and none where there is no room', () => {
    park(f, PADS[0]);
    planRoute(f, PADS[2], 1);
    expect(route.count).toBe(1);
    planRoute(f, PADS[2], 0);
    expect(route.count).toBe(0);
    startApproach(f, PADS[2], 60);
    planRoute(f, PADS[2]);
    expect(route.count).toBe(0);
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

const HOLD: Record<Cue, [number, number, number]> = {
  // pitch, roll, throttle
  lift: [0, 0, 1], climb: [-1, 0, 1], forward: [-1, 0, 0], left: [0, -1, 0], right: [0, 1, 0], slow: [1, 0, 0], over: [-1, 0, 0], down: [0, 0, -1],
};

/**
 * Somebody who has never flown anything: they hold down the key the instructor names, and
 * notice a third of a second late that it has named another. Some of them keep hold of W as
 * well while they turn, which used to be a circle round the pad that never ended.
 */
function novice(pad: Pad, keepsGoing = false): { seconds: number; rings: number } {
  let steps = 0;
  let rings = 0;
  while (steps < 90 / STEP && !(steps > 3 / STEP && f.onGround)) {
    if (steps % 20 === 0) {
      const [pitch, roll, lift] = HOLD[coach(f, pad) ?? 'forward'];
      f.inPitch = keepsGoing && roll ? -1 : pitch;
      f.inRoll = roll;
      f.inThrottle = steps < 60 ? 0 : lift;
    }
    const held = f.inThrottle;
    helm(f, pad, STEP);
    stepFlight(f, STEP);
    assist(f, pad, STEP);
    checkGround(f);
    f.inThrottle = held;
    if (throughGate(f) >= 0) rings++;
    steps++;
  }
  return { seconds: steps * STEP, rings };
}

describe('flying by hand', () => {
  it.each(PAIRS)('takes nothing but doing as the instructor says, from pad %i to pad %i', (a, b) => {
    for (const keepsGoing of [false, true]) {
      park(f, PADS[a]);
      planRoute(f, PADS[b], MOST_GATES, true);
      liftOff(true);
      const total = route.count;
      const { seconds, rings } = novice(PADS[b], keepsGoing);
      expect(padUnder(f.pos.x, f.pos.z)).toBe(b);
      expect(seconds).toBeLessThan(40);
      expect(rings).toBeGreaterThanOrEqual(keepsGoing ? 1 : total - 1);
      const g = grade(f, PADS[b]);
      expect(g.score).toBeGreaterThan(80);
      // Facing the board, or landing there was for nothing.
      expect(Math.abs(g.headingError)).toBeLessThan(0.1);
    }
  });

  it('leaves alone whatever somebody is doing themselves', () => {
    clearCourse();
    startApproach(f, PADS[2], 300, 60);
    f.heading = 0.4;
    f.inRoll = 1;
    f.inThrottle = -1;
    helm(f, PADS[2], STEP);
    expect([f.heading, f.inThrottle]).toEqual([0.4, -1]);
    // Off the controls it comes round towards the pad, and stays at its height for a while.
    f.inRoll = f.inThrottle = 0;
    helm(f, PADS[2], STEP);
    expect(f.heading).toBeLessThan(0.4);
    expect(f.inThrottle).toBe(0);
  });

  it.each([1, 3])('lifts off by itself for whoever asked, until they touch the lever, with %i steps to a frame', (steps) => {
    park(f, PADS[0]);
    planRoute(f, PADS[2]);
    liftOff(true);
    for (let i = 0; i < 12 / STEP; i++) {
      // The controls are read once a frame.
      if (i % steps === 0) f.inThrottle = 0;
      helm(f, PADS[2], STEP);
      stepFlight(f, STEP);
    }
    expect(f.pos.y).toBeGreaterThan(20);
    park(f, PADS[0]);
    liftOff(true);
    f.inThrottle = -1;
    helm(f, PADS[2], STEP);
    f.inThrottle = 0;
    helm(f, PADS[2], STEP);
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
