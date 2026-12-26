import { expect, test } from 'vitest';
import { APPROACH_DISTANCE, APPROACH_HEIGHT, DECK, distanceTo, PADS } from '../sim/pad';
import { COLUMNS, ROWS, wrap as wrap2 } from './board';
import { BOARDS } from './terminalPlan';
import { engage, planRoute, stepRoute } from '../sim/route';
import { groundHeight, isWater, RIVER_HALF, roofAt } from '../sim/site';
import { flight, park } from '../sim/state';
import { AVENUE, AVENUE_HALF, CARS, CITY, HALL, QUAY, STREET, STREET_HALF, VEHICLES } from './city';

const wrap = (v: number, every: number) => Math.abs(((v % every) + every * 1.5) % every - every / 2);

test('no building stands in the river or in a road', () => {
  for (const t of CITY.towers) {
    if (Math.abs(t.x) < 20) continue; // the halls on the islands
    expect(Math.abs(t.x) - t.w / 2).toBeGreaterThan(RIVER_HALF);
    expect(wrap(Math.abs(t.x) - QUAY, AVENUE) - t.w / 2).toBeGreaterThan(AVENUE_HALF);
    expect(wrap(t.z, STREET) - t.d / 2).toBeGreaterThan(STREET_HALF);
    expect(t.to).toBeGreaterThan(t.from);
  }
});

test('the city fits its share of the triangle budget', () => {
  expect(CITY.towers.length * 10 + CITY.trees.length * 12).toBeLessThan(66000);
});

test('every pad stands on something flat, with nothing on it and room for its boards', () => {
  for (const p of PADS) {
    const base = p.elevation - DECK;
    for (let a = 0; a < Math.PI * 2; a += 0.17) {
      for (const r of [12, 20, 31]) {
        const [x, z] = [p.x + Math.sin(a) * r, p.z + Math.cos(a) * r];
        expect(groundHeight(x, z), `${p.x} ${a} ${r}`).toBeCloseTo(base, 1);
        expect(isWater(x, z)).toBe(false);
      }
    }
    for (const t of CITY.trees) expect(distanceTo(p, t.x, t.z)).toBeGreaterThan(30);
  }
});

test('each terminal stands in front of its pad, on dry land and clear of the road, with nothing in it', () => {
  PADS.forEach((p, i) => {
    const hall = CITY.halls[i];
    // Somebody standing on the pad is looking at it: a little to the left, where there is no post in the way.
    const [x, z] = [p.x + Math.sin(p.heading + 0.12) * (HALL.front + 4), p.z + Math.cos(p.heading + 0.12) * (HALL.front + 4)];
    expect(roofAt(x, z)).toBeCloseTo(p.elevation - DECK + HALL.top + 0.6);
    const base = p.elevation - DECK;
    const under = CITY.towers.find((t) => t.to === base && Math.abs(t.x - p.x) < 1 && Math.abs(t.z - p.z) < 1);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const [cx, cz] = [hall.x + (sx * hall.w) / 2, hall.z + (sz * hall.d) / 2];
        expect(isWater(cx, cz)).toBe(false);
        if (under) {
          expect(Math.abs(cx - under.x)).toBeLessThan(under.w / 2);
          expect(Math.abs(cz - under.z)).toBeLessThan(under.d / 2);
        } else if (p.x !== 0) {
          expect(wrap(Math.abs(cx) - QUAY, AVENUE)).toBeGreaterThan(AVENUE_HALF);
          expect(wrap(cz, STREET)).toBeGreaterThan(STREET_HALF);
        }
      }
    }
    for (const t of CITY.trees) expect(Math.abs(t.x - hall.x) < hall.w / 2 + 2 && Math.abs(t.z - hall.z) < hall.d / 2 + 2).toBe(false);
  });
});

test('every board has its rows full to the width and no wider, and each row opens something', () => {
  expect(BOARDS).toHaveLength(PADS.length);
  for (const board of BOARDS) {
    expect(board).toHaveLength(ROWS);
    expect(board.some((r) => r.open)).toBe(true);
    for (const r of board) {
      expect(r.text.length).toBeLessThanOrEqual(COLUMNS);
      expect(r.text).not.toContain('PLACEHOLDER');
      if (r.text.trim()) expect(r.open).not.toBeNull();
    }
  }
  expect(wrap2('one two three four five six seven', 2)).toEqual(['ONE TWO THREE FOUR FIVE', 'SIX SEVEN']);
  expect(wrap2('Supercalifragilisticexpialidocious indeed it is a very long one', 2)[0]).toHaveLength(COLUMNS);
  expect(wrap2('a b', 3)).toEqual(['A B']);
  expect(wrap2(`${'word '.repeat(30)}`, 2)[1]).toMatch(/\.\.$/);
});

test('the autopilot clears every roof between any two of them, with room to spare', () => {
  for (const from of PADS) {
    for (const to of PADS) {
      if (from === to) continue;
      park(flight, from);
      planRoute(flight, to);
      engage();
      let least = Infinity;
      while (!stepRoute(flight, 1 / 60)) {
        const { x, y, z } = flight.pos;
        // Over the roof it is taking off from or landing on it is allowed to be near it.
        if (distanceTo(from, x, z) < 45 || distanceTo(to, x, z) < 45) continue;
        for (const [dx, dz] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) least = Math.min(least, y - roofAt(x + dx, z + dz));
      }
      expect(least).toBeGreaterThan(8);
    }
  }
});

test('a practice landing starts in clear air, and comes in over nothing taller than it', () => {
  for (const p of PADS) {
    for (let d = APPROACH_DISTANCE; d > 40; d -= 5) {
      const roof = roofAt(p.x - Math.sin(p.heading) * d, p.z - Math.cos(p.heading) * d);
      expect(roof).toBeLessThan(p.elevation + APPROACH_HEIGHT * Math.min(1, d / 180) + 4);
    }
  }
});

test('cars in one lane keep one speed and never touch', () => {
  const lanes = [...new Set(CARS.map((c) => `${c.x} ${c.z}`))].map((lane) => CARS.filter((c) => `${c.x} ${c.z}` === lane));
  const reach = (kind: number) => VEHICLES[kind].profile[0][0] - VEHICLES[kind].profile[7][0];
  expect(VEHICLES.reduce((sum, v) => sum + v.share, 0)).toBeCloseTo(1);
  for (const cars of lanes) {
    expect(new Set(cars.map((c) => c.speed)).size).toBe(1);
    const inOrder = cars.toSorted((a, b) => a.offset - b.offset);
    inOrder.forEach((c, i) => {
      const next = inOrder[(i + 1) % inOrder.length];
      const gap = (next.offset - c.offset + c.length) % c.length || c.length;
      expect(gap).toBeGreaterThan((reach(c.kind) + reach(next.kind)) / 2 + 4);
    });
  }
});
