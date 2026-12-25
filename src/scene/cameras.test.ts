import { expect, test, vi } from 'vitest';
import { PADS } from '../sim/pad';
import { circle, engage, LAP, planRoute, route, stepRoute } from '../sim/route';
import { roofAt } from '../sim/site';
import { flight, park } from '../sim/state';
import { CITY } from './city';
import type { CameraId } from './views';

// The device asks the browser about itself as soon as it is loaded.
vi.stubGlobal('window', { location: { search: '' }, matchMedia: () => ({ matches: false }) });
const { direct, stand, standBy } = await import('./cameras');

test('the cameras beside the pads stand in the open, with nothing between them and the deck', () => {
  for (const pad of PADS) {
    for (const arriving of [true, false]) {
      standBy(pad, arriving);
      for (let k = 0; k <= 1; k += 0.05) {
        const [x, z] = [stand.x + (pad.x - stand.x) * k, stand.z + (pad.z - stand.z) * k];
        expect(roofAt(x, z)).toBeLessThan(stand.y + (pad.elevation - stand.y) * k + 0.01);
      }
      for (const t of CITY.trees) expect(Math.hypot(t.x - stand.x, t.z - stand.z)).toBeGreaterThan(4);
    }
  }
});

test('a flight is shown from the ground, from behind, from the seat and from beside the pad, each long enough to take in', () => {
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) {
    park(flight, PADS[a]);
    standBy(PADS[a], false);
    planRoute(flight, PADS[b]);
    engage();
    const shots: { id: CameraId; seconds: number }[] = [{ id: 'first', seconds: 0 }];
    for (let there = false; !there; ) {
      const id = direct(shots[shots.length - 1].id, true, false, false, false, 1 / 60);
      if (id !== shots[shots.length - 1].id) shots.push({ id, seconds: 0 });
      shots[shots.length - 1].seconds += 1 / 60;
      there = stepRoute(flight, 1 / 60);
    }
    expect(shots.slice(1).map((s) => s.id)).toEqual(['stand', 'third', 'first', 'stand']);
    for (const s of shots.slice(1)) expect(s.seconds).toBeGreaterThan(2.5);
    expect(stand.pad).toBe(PADS[b]);
  }
});

test('the lap behind the start screen is clear of every roof, the camera beside it too, and joins up', () => {
  const times = (2 * Math.PI * LAP.radius) / LAP.speed;
  let start = { x: 0, z: 0 };
  for (let t = 0; t < times; t += 0.1) {
    circle(flight, 0.1);
    if (t === 0) start = { ...flight.pos };
    // The camera is inside or outside of it by as much as 23 m, and a little higher.
    for (const [dx, dz] of [[0, 0], [23, 0], [-23, 0], [0, 23], [0, -23], [16, 16], [-16, -16], [16, -16], [-16, 16]]) {
      expect(roofAt(flight.pos.x + dx, flight.pos.z + dz)).toBeLessThan(flight.pos.y - 12);
    }
    expect(Math.hypot(flight.pos.x - flight.prevPos.x, flight.pos.z - flight.prevPos.z)).toBeLessThan(LAP.speed * 0.11 + (t === 0 ? 1e9 : 0));
  }
  expect(Math.hypot(flight.pos.x - start.x, flight.pos.z - start.z)).toBeLessThan(5);
});

test('by hand it stays behind, on the pad it goes back to the seat, and nobody who asked for calm sees a cut', () => {
  expect(direct('first', true, false, true, false, 0.02)).toBe('third');
  expect(direct('third', false, true, true, false, 0.5)).toBe('third');
  expect(direct('third', false, true, true, false, 2)).toBe('first');
  // Whoever was flown there has the place to look at.
  expect(direct('stand', false, true, false, false, 2)).toBe('stand');
  // On somebody's roof there is no board to look at.
  expect(direct('third', false, false, true, false, 9)).toBe('third');
  planRoute(flight, PADS[1]);
  engage();
  for (route.t = 0; route.t < route.span; route.t += 0.5) expect(direct('first', true, false, false, true, 0.02)).toBe('first');
});
