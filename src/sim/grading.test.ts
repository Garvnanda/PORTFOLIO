import { describe, expect, it } from 'vitest';
import { grade, verdictFor } from './grading';
import { DECK_RADIUS, PADS } from './pad';
import { flight, startApproach, type Flight } from './state';

const PAD = PADS[0];

interface Touchdown {
  vs?: number; // m/s, negative is descending
  x?: number; // m from the pad centre, +right
  z?: number; // m from the pad centre, +long
  speed?: number; // m/s forward at contact
  latSpeed?: number; // m/s sideways at contact
  heading?: number; // rad
}

/** Puts the aircraft on the deck with exactly the arrival being tested. */
function touchdown({
  vs = -0.4,
  x = 0,
  z = 0,
  speed = 0,
  latSpeed = 0,
  heading = 0,
}: Touchdown = {}): Flight {
  const f = flight;
  startApproach(f, PAD, 0);
  f.vs = vs;
  f.pos.x = PAD.x + x;
  f.pos.z = PAD.z + z;
  f.pos.y = PAD.elevation;
  f.speed = speed;
  f.latSpeed = latSpeed;
  f.heading = heading;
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
  it('scores a still, centred, gentle arrival at or near 100', () => {
    const g = grade(touchdown(), PAD);
    expect(g.score).toBeGreaterThan(95);
    expect(g.verdict).toBe('GREASER.');
    expect(g.onPad).toBe(true);
  });

  it('penalises sink rate', () => {
    expect(grade(touchdown({ vs: -3 }), PAD).score).toBeLessThan(
      grade(touchdown(), PAD).score,
    );
  });

  /**
   * Radial, not lateral. A pad can be missed long and short exactly as easily
   * as left and right, which was never true of a 3km runway — and the old
   * grade, which only measured across the centreline, scored an overshoot into
   * the next field as a perfect landing.
   */
  it('measures offset radially, so long and short count as much as sideways', () => {
    const sideways = grade(touchdown({ x: 6 }), PAD);
    const long = grade(touchdown({ z: 6 }), PAD);
    expect(sideways.offset).toBeCloseTo(6, 6);
    expect(long.offset).toBeCloseTo(6, 6);
    expect(long.score).toBe(sideways.score);
    expect(long.score).toBeLessThan(grade(touchdown(), PAD).score);
  });

  /** The rotary failure mode: putting the skids down while still moving. */
  it('penalises drift, from either axis', () => {
    const still = grade(touchdown(), PAD).score;
    expect(grade(touchdown({ speed: 6 }), PAD).score).toBeLessThan(still);
    expect(grade(touchdown({ latSpeed: 6 }), PAD).score).toBeLessThan(still);
  });

  it('penalises landing across the pad marking', () => {
    const aligned = grade(touchdown(), PAD).score;
    expect(grade(touchdown({ heading: Math.PI / 2 }), PAD).score).toBeLessThan(aligned);
  });

  it('treats a heading error as the shortest way round', () => {
    // 350° off is 10° off, not 350°. Without the wrap, creeping a few degrees
    // anticlockwise through zero would cost a full lap's worth of points.
    const g = grade(touchdown({ heading: -0.02 }), PAD);
    expect(g.headingError).toBeCloseTo(-0.02, 6);
    expect(Math.abs(grade(touchdown({ heading: 2 * Math.PI - 0.02 }), PAD).headingError)).toBeLessThan(
      0.05,
    );
  });

  it('knows whether the skids ended up on the deck', () => {
    expect(grade(touchdown({ x: DECK_RADIUS - 1 }), PAD).onPad).toBe(true);
    expect(grade(touchdown({ x: DECK_RADIUS + 1 }), PAD).onPad).toBe(false);
  });

  /** No fail state, anywhere. The worst arrival imaginable still scores. */
  it('never returns a score outside 0..100, however bad the arrival', () => {
    const awful = grade(
      touchdown({ vs: -40, x: 900, z: -400, speed: 50, latSpeed: 20, heading: Math.PI }),
      PAD,
    );
    expect(awful.score).toBe(0);
    expect(awful.verdict).toBe('THAT WAS A CONTROLLED CRASH.');
  });
});
