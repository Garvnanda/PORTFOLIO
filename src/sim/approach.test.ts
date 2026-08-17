import { describe, expect, it } from 'vitest';
import { correct, idealAltitude } from './approach';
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
   * 30m are flown vertically on Up/Down, and a path that reached the deck
   * would have the aircraft arriving with forward speed still on.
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
    const before = { heading: f.heading, vs: f.vs, lat: f.latSpeed };
    for (let i = 0; i < 120; i++) correct(f, PAD, STEP);
    expect(f.heading).toBe(before.heading);
    expect(f.vs).toBe(before.vs);
    expect(f.latSpeed).toBe(before.lat);
    expect(f.funnelDev).toBeLessThan(1);
  });

  /**
   * The aircraft cannot turn any more — the arcade control scheme has no yaw
   * input — so the funnel's lateral correction is now unconditionally a
   * sideways push, whatever the forward speed happens to be.
   */
  it('slides back toward the pad when wide, and never touches heading', () => {
    const f = onApproach(800, 400);
    const heading = f.heading;
    for (let i = 0; i < 60; i++) correct(f, PAD, STEP);
    expect(f.heading).toBe(heading);
    // Negative latSpeed is to the pilot's left, toward -X — see pad.ts.
    expect(f.latSpeed).toBeLessThan(0);
  });

  it('slides back the same way whether the aircraft is moving fast or stopped', () => {
    const f = onApproach(200, 60);
    f.speed = 0;
    for (let i = 0; i < 60; i++) correct(f, PAD, STEP);
    expect(f.heading).toBeCloseTo(0, 6);
    expect(f.latSpeed).toBeLessThan(0);
  });

  /**
   * The vertical correction has to move `vs` directly. Up/Down arrows are the
   * only altitude control this model has — there is no pitch to nudge instead,
   * and no intermediate collective layer to push through.
   */
  it('lowers vertical speed when high and raises it when low', () => {
    const high = onApproach(800, 0, 400);
    for (let i = 0; i < 60; i++) correct(high, PAD, STEP);
    expect(high.vs).toBeLessThan(0);

    const low = onApproach(800, 0, -400);
    for (let i = 0; i < 60; i++) correct(low, PAD, STEP);
    expect(low.vs).toBeGreaterThan(0);
  });

  it('leaves forward speed alone entirely — the funnel only ever steers, never throttles', () => {
    const f = onApproach(800, 0, 400);
    const speed = f.speed;
    for (let i = 0; i < 60; i++) correct(f, PAD, STEP);
    expect(f.speed).toBe(speed);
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
});
