/**
 * The four places to land. One city, one frame of reference: everything in `sim/` and
 * `scene/` is measured from the first of them.
 *
 * AXIS CONVENTION. Heading 0 looks along +Z, and direction of travel is
 * (sin heading, cos heading), so a *positive* heading walks the aircraft toward +X.
 * Three.js is right-handed, so when facing +Z the pilot's right hand points toward -X:
 * a positive heading is a turn to the pilot's LEFT. See TURN_GAIN in flightModel.ts for
 * why that matters.
 */
export interface Pad {
  readonly x: number; // m, pad centre
  readonly z: number; // m, pad centre
  /** m above the streets, of the deck the skids stand on. */
  readonly elevation: number;
  /** rad, the way the aircraft stands on it: facing what there is to read. */
  readonly heading: number;
}

/** m, the painted touchdown circle. */
export const PAD_RADIUS = 5;
/**
 * m, the deck you can stand on. Wide enough for the rotor, which is 11.9m across, with a few
 * metres to spare: a near miss should still be on the deck.
 */
export const DECK_RADIUS = 8.6;
/** m, the deck above whatever the pad is built on. */
export const DECK = 1.51;
/** m, the roof the second pad is on. */
export const ROOF = 34;

const DEG = Math.PI / 180;

/**
 * Which place is which is `content/portfolio.ts`: the order here is the order there.
 *
 * The first looks up the river, and the other three are all in sight of it: one on a roof
 * to the left, one on the next island, one in a park to the right. Each faces away from the
 * others, so that what it has to show is in front of whoever flies in.
 */
export const PADS: readonly Pad[] = [
  { x: 0, z: 0, elevation: DECK, heading: 0 },
  { x: 267, z: 336, elevation: ROOF + DECK, heading: 90 * DEG },
  { x: 0, z: 576, elevation: DECK, heading: 0 },
  { x: -149, z: 240, elevation: DECK, heading: -90 * DEG },
];

/** Which pad a point is over, or -1. */
export function padUnder(x: number, z: number): number {
  for (let i = 0; i < PADS.length; i++) {
    const dx = x - PADS[i].x;
    const dz = z - PADS[i].z;
    if (dx * dx + dz * dz <= DECK_RADIUS * DECK_RADIUS) return i;
  }
  return -1;
}

export const distanceTo = (pad: Pad, x: number, z: number): number => {
  const dx = x - pad.x;
  const dz = z - pad.z;
  return Math.sqrt(dx * dx + dz * dz);
};

/** The one nearest to a point. */
export function nearestPad(x: number, z: number): Pad {
  let best = PADS[0];
  for (let i = 1; i < PADS.length; i++) if (distanceTo(PADS[i], x, z) < distanceTo(best, x, z)) best = PADS[i];
  return best;
}

/** Where `R` puts somebody who is practising a landing: out here, this high above the deck. */
export const APPROACH_DISTANCE = 260; // m
export const APPROACH_HEIGHT = 45; // m
