import { expect, test, vi } from 'vitest';
import './city';
import { assist, checkGround, helm } from '../sim/assist';
import { stepFlight } from '../sim/flightModel';
import { PADS } from '../sim/pad';
import { clearCourse } from '../sim/route';
import { roofAt } from '../sim/site';
import { flight as f, park } from '../sim/state';

/** By hand, badly, in the city as it is built: what the tests in `sim/` have no buildings for. */
vi.stubGlobal('window', { location: { search: '' }, matchMedia: () => ({ matches: false }) });
const { placeCamera, rest, seat } = await import('./cameras');

const STEP = 1 / 60;
const ROTOR = 5.95; // m

/** m from the mast to the nearest thing it could hit, as far as the tips of the rotor. */
function toWall(): number {
  let nearest = Infinity;
  for (let a = 0; a < 16; a++) {
    for (const r of [0, 2, 4, ROTOR]) {
      const roof = roofAt(f.pos.x + Math.sin(a * 0.3927) * r, f.pos.z + Math.cos(a * 0.3927) * r);
      if (roof > 1.5 && roof > f.pos.y + 1) nearest = Math.min(nearest, r);
    }
  }
  return nearest;
}

test('whatever anybody does with the stick, no part of the aircraft meets a building, and nothing stops it dead', { timeout: 30_000 }, () => {
  for (let k = 0; k < 40; k++) {
    clearCourse();
    park(f, PADS[k % 4]);
    f.pos.y += 12 + (k % 7) * 9;
    f.onGround = false;
    f.heading = k * 0.7;
    const to = PADS[(k + 1) % 4];
    for (let i = 0; i < 1200; i++) {
      const way = Math.sin(k * 31 + Math.floor(i / 90) * 630) * 3;
      const lever = k % 3 === 0 ? -1 : 0;
      f.inPitch = -1;
      f.inRoll = way > 2 ? 1 : way < -2 ? -1 : 0;
      f.inThrottle = lever;
      const was: number = f.speed;
      const down: boolean = f.onGround;
      helm(f, to, STEP);
      stepFlight(f, STEP);
      assist(f, to, STEP);
      checkGround(f);
      // Asked for by hand: `expect` seventy thousand times over takes longer than all the flying.
      const wall = toWall();
      const brake: number = down || f.onGround ? 0 : Math.abs(f.speed - was) / STEP;
      if (wall < Infinity || brake > 300) expect.fail(`flight ${k}, step ${i}: a building ${wall} m off, braking at ${brake.toFixed()} m/s2, at ${f.pos.x.toFixed()}, ${f.pos.y.toFixed(1)}, ${f.pos.z.toFixed()}, going ${was.toFixed(1)}, ${f.vs.toFixed(1)}`);
    }
  }
});

test('turning on the spot between buildings, the camera behind it stays out of them and does not jump', () => {
  for (let k = 0; k < 30; k++) {
    clearCourse();
    park(f, PADS[0]);
    f.pos.x = (k % 2 ? 1 : -1) * (90 + 118 * (k % 3));
    f.pos.z = 96 * (k % 5) + 40;
    f.pos.y = 8 + (k % 4) * 4;
    f.onGround = false;
    f.heading = k * 0.7;
    const at = seat.position.clone();
    const step = at.clone();
    for (let i = 0; i < 1200; i++) {
      f.inPitch = i % 400 < 120 ? -1 : i % 400 > 330 ? 1 : 0;
      f.inRoll = k % 2 ? 1 : -1;
      stepFlight(f, STEP);
      assist(f, PADS[0], STEP);
      checkGround(f);
      rest('third', true, STEP);
      if (i === 0) placeCamera(null, 1, 'first', 'flying', true, STEP);
      placeCamera(null, 1, 'third', 'flying', true, STEP);
      const { x, y, z } = seat.position;
      expect(roofAt(x, z), `flight ${k}, step ${i}`).toBeLessThan(y);
      // How much further or shorter this step was than the last.
      if (i > 2) expect(Math.hypot(x - at.x - step.x, y - at.y - step.y, z - at.z - step.z)).toBeLessThan(1.5);
      step.set(x - at.x, y - at.y, z - at.z);
      at.copy(seat.position);
    }
  }
});
