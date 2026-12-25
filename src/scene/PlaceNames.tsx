import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import { DECK, distanceTo, nearestPad, PADS, type Pad } from '../sim/pad';
import { flight } from '../sim/state';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { HALL } from './city';

/**
 * Keeps the names of the places over the places. The names are buttons on the page, not
 * things in the scene, so that they are sharp at any distance and a keyboard can reach them;
 * all this does is move them, by writing to their style.
 */
/** The buttons, handed over by `ui/Places.tsx`. */
export const places: (HTMLButtonElement | null)[] = [];
const STALK = 46; // px, from the roof up to the name
const LONGEST = 150; // px
/** px. Higher for the one it is bound for: under the name is the pad, and somebody aiming for it. */
const BOUND_STALK = 118;
const RAIL = HALL.top + 1.2; // m, the edge of the roof of a terminal
const NEAREST = 70; // m. Closer than this the place itself is what there is to look at.
const MARGIN = 0.9; // of half the frame
const TOP = 104; // px, clear of the bar
const NARROW = 700; // px
const TOP_NARROW = 150; // px, where the bar is two rows
/** px from the side of the window, for the one it is bound for when that is out of the picture. */
const EDGE = 96;
const TENS = 10; // m. Nobody can use the metres in between.
/** What each says it is away, so that it is only written when that changes. */
const said = PADS.map(() => -1);
/** px, where the name it is bound for stood a frame ago. Another in line with it, further off, would show round its edges. */
let boundX = 0;
let boundY = -1000;
const CLEAR = { x: 130, y: 34 } as const;
const _at = new Vector3();
const _rail = new Vector3();
const _seen = new Vector3();

/**
 * Whether a terminal stands between the camera and a place, and if so where the line of sight
 * goes over the edge of its roof, into `_rail`. That is where the name has to stand then.
 */
function behindHall(camera: Vector3, to: Pad): boolean {
  const near = nearestPad(camera.x, camera.z);
  const sin = Math.sin(near.heading);
  const cos = Math.cos(near.heading);
  const x = camera.x - near.x;
  const z = camera.z - near.z;
  const dx = to.x - camera.x;
  const dz = to.z - camera.z;
  const along = dx * sin + dz * cos;
  const t = (HALL.front - (x * sin + z * cos)) / along;
  if (near === to || along <= 0 || t <= 0) return false;
  const aside = (z + dz * t) * sin - (x + dx * t) * cos;
  _rail.set(camera.x + dx * t, near.elevation - DECK + RAIL, camera.z + dz * t);
  return aside > HALL.left - 5 && aside < HALL.right + 4 && camera.y < _rail.y;
}

export function PlaceNames() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  useFrame(() => {
    const { phase, view, pad } = useGame.getState();
    const { auto, arrows } = useCockpit.getState();
    const under = size.width <= NARROW ? TOP_NARROW : TOP;
    const up = phase === 'landed' || phase === 'flying';
    if (phase !== 'flying') boundY = -1000;
    for (let i = 0; i < PADS.length; i++) {
      const el = places[i];
      if (!el) continue;
      const p = PADS[i];
      const bound = phase === 'flying' && i === pad && (auto || arrows);
      const away = distanceTo(p, camera.position.x, camera.position.z);
      _at.set(p.x, p.elevation + RAIL, p.z).project(camera);
      const roof = ((1 - _at.y) * size.height) / 2;
      let foot = roof;
      if (behindHall(camera.position, p)) foot = Math.min(roof, ((1 - _rail.project(camera).y) * size.height) / 2);
      const across = ((_at.x + 1) * size.width) / 2;
      const wanted = foot - (bound ? BOUND_STALK : STALK);
      const top = Math.max(wanted, under);
      // Below the top of the panel there is no window to see it through.
      // And looking down at the panel, a name held at the top would only be in the way of it.
      // The others can be done without where they would be held a long way off their roofs.
      const covered = !bound && Math.abs(across - boundX) < CLEAR.x && Math.abs(top - boundY) < CLEAR.y;
      const seen = up && !covered && away > NEAREST && (bound || wanted > under - STALK) && _at.z < 1 && Math.abs(_at.x) < MARGIN && _at.y < 1.2 && _at.y > (view === 'first' ? -0.12 : -0.7);
      // Where it is going is always there to steer by: at the side it is off to, if it is not in the picture.
      if (bound) {
        boundX = across;
        boundY = seen ? top : -1000;
      }
      const lost = bound && !auto && !seen && view !== 'stand' && away > NEAREST;
      const straight = Math.abs(_at.x) < MARGIN && _at.z < 1;
      const side = !lost ? '' : straight ? 'down' : _seen.set(p.x, p.elevation, p.z).applyMatrix4(camera.matrixWorldInverse).x < 0 ? 'left' : 'right';
      const on = seen || lost ? 'true' : 'false';
      if (el.dataset.on !== on) el.dataset.on = on;
      if (el.dataset.side !== side) el.dataset.side = side;
      if (on === 'false') continue;
      const tens = bound && !auto ? Math.round(flight.distToPad / TENS) : -1;
      if (tens !== said[i]) {
        said[i] = tens;
        el.lastElementChild!.textContent = tens < 0 ? '' : `${tens * TENS} m`;
      }
      if (lost) {
        const x = straight ? across : side === 'left' ? EDGE : size.width - EDGE;
        el.style.transform = `translate(${x}px, ${size.height * 0.3}px) translate(-50%, -50%)`;
        continue;
      }
      el.style.transform = `translate(${across}px, ${top}px) translate(-50%, -100%)`;
      el.style.setProperty('--stalk', `${Math.min(Math.max(foot - top, 0), LONGEST)}px`);
    }
  });
  return null;
}
