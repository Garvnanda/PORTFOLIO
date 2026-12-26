import { expect, test, vi } from 'vitest';
import { PADS } from '../sim/pad';
import { engage, planRoute, route, stepRoute } from '../sim/route';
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
