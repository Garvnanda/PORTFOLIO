import { expect, test } from 'vitest';
import type { BufferGeometry } from 'three';
import { buildAirframe, buildRotor } from './airframe';
import { addCabin, buildStick } from './cabin';
import { layoutFor } from './terrainParts';

const triangles = (g: BufferGeometry) => g.index!.count / 3;

test('the aircraft is whole, finite and within its budget', () => {
  const { hull, lining, glass } = buildAirframe();
  addCabin(lining);
  const parts = [hull, lining.build(), glass, buildRotor(), buildStick()];
  for (const g of parts) {
    for (const name of ['position', 'normal', 'color']) {
      expect(Array.from(g.getAttribute(name).array).every(Number.isFinite), name).toBe(true);
    }
  }
  expect(parts.reduce((sum, g) => sum + triangles(g), 0)).toBeLessThan(20000);

  // Sits on its skids: the flight model lands y = 0.
  hull.computeBoundingBox();
  expect(hull.boundingBox!.min.y).toBeCloseTo(0, 2);
});

test('nothing at any pad stands in the approach lane', () => {
  for (let pad = 0; pad < 4; pad++) {
    const { buildings, trees } = layoutFor(pad);
    for (const at of [...buildings, ...trees]) {
      if (at.z < 0) expect(Math.abs(at.x), `pad ${pad + 1}`).toBeGreaterThan(48);
    }
  }
});
