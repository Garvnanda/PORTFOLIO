import { describe, expect, it } from 'vitest';
import { correct, idealAltitude } from './corridor';
import { RUNWAY } from './runway';
import { flight, resetFlight, type Flight } from './state';

const STEP = 1 / 60;

function at(dist: number, x: number, y?: number): Flight {
  const f = flight;
  resetFlight(f, dist);
  f.pos.x = x;
  if (y !== undefined) f.pos.y = y;
  return f;
}

describe('idealAltitude', () => {
  it('is on the ground at the threshold and climbs at 3°', () => {
    expect(idealAltitude(RUNWAY, 0)).toBe(RUNWAY.elevation);
    // tan(3°) ≈ 0.0524, so 2km out is ~105m.
    expect(idealAltitude(RUNWAY, 2000)).toBeCloseTo(104.8, 0);
  });

  it('never goes below the runway past the threshold', () => {
    expect(idealAltitude(RUNWAY, -500)).toBe(RUNWAY.elevation);
  });
});

describe('correct', () => {
  /**
   * The single most important property in the file. A player inside the cone
   * must feel nothing whatsoever — the moment the corridor is detectable, the
   * aircraft stops feeling like theirs.
   */
  it('applies no force at all inside the cone', () => {
    const f = at(3000, 20); // 20m off centre at 3km — well inside
    f.heading = 0.05;
    f.pitch = -0.04;
    const heading = f.heading;
    const pitch = f.pitch;

    for (let i = 0; i < 120; i++) correct(f, RUNWAY, STEP);

    expect(f.heading).toBe(heading);
    expect(f.pitch).toBe(pitch);
  });

  it('pushes back toward the centreline when far outside it', () => {
    const f = at(3000, 2000); // 2km off centre, way outside
    const before = f.heading;
    for (let i = 0; i < 60; i++) correct(f, RUNWAY, STEP);
    // Heading must go negative to walk back toward -X. See runway.ts.
    expect(f.heading).toBeLessThan(before);
  });

  it('pushes the nose down when far above the glideslope', () => {
    const f = at(3000, 0, 2000); // ~1840m high
    for (let i = 0; i < 60; i++) correct(f, RUNWAY, STEP);
    expect(f.pitch).toBeLessThan(0);
  });

  it('pushes the nose up when far below the glideslope', () => {
    const f = at(3000, 0, 5);
    for (let i = 0; i < 60; i++) correct(f, RUNWAY, STEP);
    expect(f.pitch).toBeGreaterThan(0);
  });

  it('narrows as the runway approaches', () => {
    // 300m off centre is inside the cone at 5km and outside it on short final.
    const far = at(5000, 300);
    correct(far, RUNWAY, STEP);
    expect(far.corridorDev).toBeLessThan(1);

    const near = at(500, 300);
    correct(near, RUNWAY, STEP);
    expect(near.corridorDev).toBeGreaterThan(1);
  });

  it('reports zero deviation when dead centre and on the slope', () => {
    const f = at(3000, 0);
    correct(f, RUNWAY, STEP);
    expect(f.corridorDev).toBeCloseTo(0, 6);
    expect(f.latError).toBeCloseTo(0, 6);
    expect(f.gsError).toBeCloseTo(0, 6);
  });

  it('stops correcting once the wheels are down', () => {
    const f = at(500, 2000);
    f.onGround = true;
    const heading = f.heading;
    for (let i = 0; i < 60; i++) correct(f, RUNWAY, STEP);
    expect(f.heading).toBe(heading);
  });
});
