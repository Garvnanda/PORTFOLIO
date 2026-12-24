import { describe, expect, it } from 'vitest';
import { correct, idealAltitude } from './approach';
import { stepFlight } from './flightModel';
import { APPROACH_ANGLE, HOVER_HEIGHT, PAD } from './pad';
import { flight, resetFlight, type Flight } from './state';

const STEP = 1 / 60;

function onApproach(dist: number, x = 0, dy = 0): Flight {
  const f = flight;
  resetFlight(f, dist);
  f.pos.x = PAD.x + x;
  f.pos.y = idealAltitude(PAD, dist) + dy;
  return f;
}

describe('idealAltitude', () => {
  /**
   * The structural difference from the runway glideslope it replaces: the path
   * aims at a point *in the air* over the pad, not at the pad itself. The last
   * 30m are flown vertically on the collective, and a path that reached the
   * deck would have the aircraft arriving with forward speed still on.
   */
  it('ends at the hover point, not on the deck', () => {
    expect(idealAltitude(PAD, 0)).toBeCloseTo(PAD.elevation + HOVER_HEIGHT, 6);
  });

  it('climbs away from the pad at the approach angle', () => {
    const dist = 1000;
    expect(idealAltitude(PAD, dist)).toBeCloseTo(
      PAD.elevation + HOVER_HEIGHT + dist * Math.tan(APPROACH_ANGLE),
      6,
    );
  });

  it('never dips below the hover point past the pad', () => {
    expect(idealAltitude(PAD, -500)).toBeCloseTo(PAD.elevation + HOVER_HEIGHT, 6);
  });
});

describe('correct', () => {
  /**
   * The rule the whole design rests on. A player flying a good approach must
   * feel nothing whatsoever — the moment the funnel is detectable, it has taken
   * the aircraft off them.
   */
  it('does absolutely nothing to an aircraft inside the funnel', () => {
    const f = onApproach(800);
    const before = { heading: f.heading, collective: f.collective, lat: f.latSpeed };
    for (let i = 0; i < 120; i++) correct(f, PAD, STEP);
    expect(f.heading).toBe(before.heading);
    expect(f.collective).toBe(before.collective);
    expect(f.latSpeed).toBe(before.lat);
    expect(f.funnelDev).toBeLessThan(1);
  });

  it('steers back toward the pad when wide and moving', () => {
    const f = onApproach(800, 400);
    f.speed = 40;
    for (let i = 0; i < 60; i++) correct(f, PAD, STEP);
    // Heading must go negative to walk back toward -X. See pad.ts.
    expect(f.heading).toBeLessThan(0);
  });

  /**
   * Steering a stationary helicopter toward the pad achieves nothing but a bad
   * heading score. Below TURN_SPEED the funnel slides it across instead — the
   * same split the flight model makes for the bank input.
   */
  it('slides back toward the pad when wide and slow, without yawing', () => {
    // Flown through stepFlight and judged on position, not on latSpeed's sign:
    // the sign-only version of this test passed for months while the funnel was
    // pushing a hovering aircraft *away* from the pad.
    for (const x of [60, -60]) {
      const f = onApproach(200, x);
      f.speed = 0;
      for (let i = 0; i < 300; i++) {
        stepFlight(f, STEP);
        correct(f, PAD, STEP);
      }
      expect(f.heading).toBeCloseTo(0, 6);
      expect(Math.abs(f.pos.x)).toBeLessThan(58);
    }
  });

  /**
   * The vertical correction has to move the collective. On the rotary model
   * pitch is *speed*, so the runway version's trick of nudging the pitch would
   * quietly shove the aircraft along the approach instead of down it.
   */
  it('lowers the collective when high and raises it when low', () => {
    const high = onApproach(800, 0, 400);
    for (let i = 0; i < 60; i++) correct(high, PAD, STEP);
    expect(high.collective).toBeLessThan(0);

    const low = onApproach(800, 0, -400);
    for (let i = 0; i < 60; i++) correct(low, PAD, STEP);
    expect(low.collective).toBeGreaterThan(0);
  });

  it('leaves the cyclic alone entirely — that axis is speed now', () => {
    const f = onApproach(800, 0, 400);
    const pitch = f.pitch;
    for (let i = 0; i < 60; i++) correct(f, PAD, STEP);
    expect(f.pitch).toBe(pitch);
  });

  /**
   * The bug the runway version shipped with, carried forward as a test because
   * the same mistake is available here: with symmetric slack the allowance
   * below the path is wider than the path's own height for most of the
   * approach, so "too low" becomes unreachable and the aircraft is free to
   * descend into the ground short of the pad.
   */
  it('catches an undershoot, not just an overshoot', () => {
    const f = onApproach(400);
    f.pos.y = PAD.elevation + 2; // barely above the deck, 400m out
    correct(f, PAD, STEP);
    expect(f.funnelDev).toBeGreaterThan(1);
  });

  it('narrows as the pad approaches', () => {
    const far = onApproach(1500, 150);
    correct(far, PAD, STEP);
    expect(far.funnelDev).toBeLessThan(1);

    const near = onApproach(120, 150);
    correct(near, PAD, STEP);
    expect(near.funnelDev).toBeGreaterThan(1);
  });

  it('reports zero deviation dead centre', () => {
    const f = onApproach(700);
    correct(f, PAD, STEP);
    expect(f.funnelDev).toBeCloseTo(0, 6);
  });

  it('stops correcting once the skids are down', () => {
    const f = onApproach(0, 400);
    f.onGround = true;
    const heading = f.heading;
    for (let i = 0; i < 60; i++) correct(f, PAD, STEP);
    expect(f.heading).toBe(heading);
    expect(f.funnelDev).toBe(0);
  });

  it('writes the figures the guidance meshes read', () => {
    const f = onApproach(600, 25);
    correct(f, PAD, STEP);
    expect(f.distToPad).toBeCloseTo(600, 6);
    expect(f.latError).toBeCloseTo(25, 6);
    expect(f.gsError).toBeCloseTo(0, 6);
  });

  it('leaves a low hover over the pad alone, but still catches an undershoot', () => {
    const f = flight;
    resetFlight(f);
    f.pos.x = 0;
    f.pos.y = PAD.elevation + 1;
    f.pos.z = PAD.z - 5;
    f.collective = 0;
    correct(f, PAD, 1 / 60);
    expect(f.collective).toBe(0);
    expect(f.funnelDev).toBeLessThan(0.7);

    f.pos.z = PAD.z - 60;
    correct(f, PAD, 1 / 60);
    expect(f.collective).toBeGreaterThan(0);
  });
});
