import { describe, expect, it } from 'vitest';
import { grade, verdictFor } from './grading';
import { RUNWAY } from './runway';
import { flight, resetFlight, type Flight } from './state';

/** A touchdown with the given sink rate, offset, and distance past the threshold. */
function touchdown(vs: number, x: number, past: number, pitch = 0.05): Flight {
  const f = flight;
  resetFlight(f);
  f.vs = vs;
  f.pos.x = x;
  f.pos.z = RUNWAY.z + past;
  f.pos.y = RUNWAY.elevation;
  f.pitch = pitch;
  return f;
}

describe('verdictFor', () => {
  it('reads in a dry ATC register across every band', () => {
    expect(verdictFor(50)).toBe('GREASER.');
    expect(verdictFor(180)).toBe('GOOD LANDING.');
    expect(verdictFor(300)).toBe('FIRM.');
    expect(verdictFor(500)).toBe('HARD LANDING. INSPECTION REQUIRED.');
    expect(verdictFor(900)).toBe('THAT WAS A CONTROLLED CRASH.');
  });

  it('has no gaps at the band boundaries', () => {
    for (let fpm = 0; fpm < 1200; fpm += 7) {
      expect(verdictFor(fpm)).toBeTypeOf('string');
      expect(verdictFor(fpm).length).toBeGreaterThan(0);
    }
  });
});

describe('grade', () => {
  it('scores a perfect touchdown at or near 100', () => {
    const g = grade(touchdown(-0.4, 0, 300), RUNWAY);
    expect(g.score).toBeGreaterThan(95);
    expect(g.verdict).toBe('GREASER.');
    expect(g.flared).toBe(true);
  });

  it('penalises sink rate', () => {
    const soft = grade(touchdown(-0.4, 0, 300), RUNWAY).score;
    const hard = grade(touchdown(-3, 0, 300), RUNWAY).score;
    expect(hard).toBeLessThan(soft);
  });

  it('penalises being off the centreline', () => {
    const centred = grade(touchdown(-0.4, 0, 300), RUNWAY).score;
    const offset = grade(touchdown(-0.4, 15, 300), RUNWAY).score;
    expect(offset).toBeLessThan(centred);
  });

  it('penalises missing the touchdown zone in either direction', () => {
    const onZone = grade(touchdown(-0.4, 0, 300), RUNWAY).score;
    expect(grade(touchdown(-0.4, 0, 30), RUNWAY).score).toBeLessThan(onZone);
    expect(grade(touchdown(-0.4, 0, 1200), RUNWAY).score).toBeLessThan(onZone);
  });

  it('penalises not flaring', () => {
    const flared = grade(touchdown(-0.4, 0, 300, 0.05), RUNWAY).score;
    const flat = grade(touchdown(-0.4, 0, 300, -0.01), RUNWAY).score;
    expect(flared - flat).toBe(15);
  });

  /** No fail state, anywhere. The worst arrival imaginable still scores. */
  it('never returns a score outside 0..100, however bad the arrival', () => {
    const awful = grade(touchdown(-40, 900, 2800, -0.3), RUNWAY);
    expect(awful.score).toBeGreaterThanOrEqual(0);
    expect(awful.score).toBeLessThanOrEqual(100);
    expect(awful.verdict).toBe('THAT WAS A CONTROLLED CRASH.');
  });

  it('reports centreline offset as a distance, not a signed position', () => {
    expect(grade(touchdown(-0.4, -12, 300), RUNWAY).centreline).toBeCloseTo(12, 6);
  });
});
