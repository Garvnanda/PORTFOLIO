import { expect, test } from 'vitest';
import { ShapeGeometry } from 'three';
import { PLACES, SECTIONS } from '../content/portfolio';
import { drawn, setLine } from '../letters';
import { ENTRIES } from '../store/library';
import { TIMES } from '../store/useSettings';
import { outlines } from './lettering';

const SAID = [ENTRIES.about[0].name, ...TIMES, ...SECTIONS.map((s) => s.label), ...PLACES].map((t) => t.toUpperCase());

test('every letter the start screen, the roofs and the titles have to say is drawn', () => {
  expect([...new Set(SAID.join(''))].filter((l) => !drawn(l))).toEqual([]);
});

test('every letter stands on the line, and keeps to its own room', () => {
  for (const line of [...SAID, 'BCDEFGHIJKLMNOPRSTUVWXYZA']) {
    const { letters, w } = setLine([...line].filter((l) => drawn(l) && l !== '+').join(''));
    let last = -Infinity;
    for (const { d, x } of letters) {
      expect(x).toBeGreaterThan(last);
      last = x;
      const g = new ShapeGeometry(outlines(d), 6);
      g.computeBoundingBox();
      const { min, max } = g.boundingBox!;
      expect(min.x).toBeGreaterThanOrEqual(-0.5);
      expect(x + max.x).toBeLessThanOrEqual(w + 0.5);
      expect([min.y, max.y].map(Math.round)).toSatisfy(([foot, head]: number[]) => foot >= -2 && foot <= 0 && head >= 100 && head <= 102);
    }
  }
});
