import { hash } from './meshKit';
import { DECK, distanceTo, PADS, ROOF } from '../sim/pad';
import { ISLANDS, raise, RIVER_HALF } from '../sim/site';

/**
 * Where everything in the city stands. What it looks like is `Streets.tsx` and `Ground.tsx`.
 *
 * One street grid, drawn by the ground shader from the constants below and built upon from
 * the same ones, so a building cannot stand in a road. All four places to land are in it.
 */
export const QUAY = 90; // m, centre line of the road along each bank
export const AVENUE = 118; // m between the roads that run with the river
export const STREET = 96; // m between the ones that cross it
export const AVENUE_HALF = 7; // m, kerb to centre line
export const STREET_HALF = 6; // m
export const PAVEMENT = 3.4; // m
export const LAMP_EVERY = 32; // m along every road

const COLUMNS = 6; // blocks back from either bank
/** The coarse outskirts reach this many. */
const FAR_COLUMNS = 14;
export const FROM = -9; // streets, behind the first pad
export const TO = 17; // streets, beyond the last

/** Streets that carry on over the river. The first is the big one, in the middle of everything. */
export const BRIDGES: readonly number[] = [3 * STREET, 9 * STREET, -3 * STREET];

/** The two it is hung from, across the river. */
export const PYLONS = [-36, 36] as const; // m

/**
 * The name, on the side of the bridge behind the first pad that faces down the river: see
 * `NameSign.tsx`. Whoever reads it has the whole city behind it.
 */
export const SIGN = {
  z: BRIDGES[2] - 9.6,
  foot: 10.2, // m, above the streets
  tall: 12.5, // m, at most
  half: 52, // m, at most
  reach: 330, // m of river in front of it, with its light on it
} as const;

export interface Tower {
  readonly x: number; // m, centre
  readonly z: number;
  readonly w: number; // m
  readonly d: number;
  readonly from: number; // m, foot of this piece: a setback stands on the piece below
  readonly to: number; // m
  readonly style: number; // see FACADES in Streets.tsx
  readonly seed: number;
}

export interface Tree {
  readonly x: number;
  readonly z: number;
  readonly rotY: number; // rad
  readonly scale: number;
}

export interface Lamp {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * The terminal at each pad, measured from the middle of the pad: how far to the left and right
 * of straight ahead it reaches, how far off its front is, how deep it is and how high.
 * It is `terminalPlan.ts`.
 */
export const HALL = { left: -23.2, right: 14, front: 34, depth: 8.5, top: 13.6 } as const; // m

export interface City {
  readonly towers: readonly Tower[];
  /** The four terminals, as plain boxes. */
  readonly halls: readonly Tower[];
  readonly trees: readonly Tree[];
  /** Red lights on the tallest roofs. */
  readonly beacons: readonly Lamp[];
  readonly parks: readonly Tree[];
}

/** Where the tall buildings gather, and how tall. Behind the second pad, seen from the first. */
const DOWNTOWN = { x: 440, z: 640, spread: 330, peak: 190 } as const; // m
/** Share of blocks left green. */
const GREEN = 0.16;
/** m round a pad in which nothing stands higher than it can be seen over. */
const OPEN = 175;
const LOW = 26; // m
/** m round a pad that is kept clear of trees: its lamps stand there. */
const CLEARING = 33;

const LOT = { w: AVENUE - (AVENUE_HALF + PAVEMENT) * 2, d: STREET - (STREET_HALF + PAVEMENT) * 2 } as const;

function build(): City {
  let n = 20031;
  const rnd = () => hash((n += 1.618));
  const towers: Tower[] = [];
  const trees: Tree[] = [];
  const parks: Tree[] = [];
  const beacons: Lamp[] = [];
  const halls = PADS.map((p): Tower => {
    const [sin, cos] = [Math.round(Math.sin(p.heading)), Math.round(Math.cos(p.heading))];
    const [ahead, aside] = [HALL.front + HALL.depth / 2, (HALL.left + HALL.right) / 2];
    const [w, d] = [HALL.right - HALL.left + 1.4, HALL.depth];
    // To the right of somebody facing (sin, cos) is (-cos, sin).
    const foot = p.elevation - DECK;
    return { x: p.x + sin * ahead - cos * aside, z: p.z + cos * ahead + sin * aside, w: cos ? w : d, d: cos ? d : w, from: foot, to: foot + HALL.top + 0.6, style: 0, seed: 0 };
  });
  const tree = (x: number, z: number, scale: number) => {
    const [px, r] = [rnd() * Math.PI, CLEARING];
    if (halls.some((t) => Math.abs(x - t.x) < t.w / 2 + 3.5 && Math.abs(z - t.z) < t.d / 2 + 3.5)) return;
    if (PADS.every((p) => distanceTo(p, x, z) > r)) trees.push({ x, z, scale, rotY: px });
  };

  const put = (x: number, z: number, w: number, d: number, height: number) => {
    const seed = rnd();
    const tall = height > 62;
    // Glass for the tall ones, ribbon windows and flats for the middle, brick lower down.
    const style = tall ? (rnd() < 0.62 ? 0 : 1) : height > 26 ? (rnd() < 0.4 ? 1 : 2) : rnd() < 0.45 ? 2 : 3;
    const piece = (inset: number, from: number, to: number) =>
      towers.push({ x, z, w: w - inset * 2, d: d - inset * 2, from, to, style, seed });
    if (tall) {
      const podium = 9 + rnd() * 9;
      const waist = height * (0.55 + rnd() * 0.25);
      towers.push({ x, z, w: w * 1.28, d: d * 1.28, from: 0, to: podium, style: 1, seed: rnd() });
      piece(0, podium, waist);
      piece(2.5 + rnd() * 3, waist, height);
      piece(w * 0.3, height, height + 5 + rnd() * 7);
      if (height > 95) beacons.push({ x, y: height + 13, z });
    } else {
      piece(0, 0, height);
      if (height > 22 && rnd() < 0.5) piece(3, height, height + 3.4);
      // Plant on the roof: what makes a box a building from above.
      const units = Math.abs(x) < 420 && z > -300 ? 1 + Math.floor(rnd() * 3) : 0;
      for (let i = 0; i < units; i++) {
        const s = 2 + rnd() * 3.5;
        towers.push({
          x: x + (rnd() - 0.5) * (w - s - 3), z: z + (rnd() - 0.5) * (d - s - 3),
          w: s, d: s * (0.5 + rnd() * 0.5), from: height, to: height + 1.4 + rnd() * 2.2, style: 4, seed,
        });
      }
    }
  };

  for (const side of [-1, 1]) {
    for (let col = 0; col < COLUMNS; col++) {
      for (let row = FROM; row < TO; row++) {
        const x = side * (QUAY + (col + 0.5) * AVENUE);
        const z = (row + 0.5) * STREET;
        const { w, d } = LOT;
        const near = Math.exp(-(((x - DOWNTOWN.x) / DOWNTOWN.spread) ** 2 + ((z - DOWNTOWN.z) / DOWNTOWN.spread) ** 2));
        const nearest = Math.min(...PADS.map((p) => distanceTo(p, x, z)));
        const full = 11 + 15 * rnd() + DOWNTOWN.peak * near ** 1.4 * (0.35 + 0.65 * rnd());
        const height = nearest < OPEN ? Math.min(full, LOW) : full;
        const here = PADS.find((p) => p.x === x && p.z === z);
        if (here && here.elevation > DECK) {
          // One building the size of the block, with a pad on it.
          towers.push({ x, z, w: w - 6, d: d - 4, from: 0, to: ROOF, style: 1, seed: 0.61 });
          continue;
        }
        if (here || (rnd() < GREEN && near < 0.6)) {
          parks.push({ x, z, scale: 1, rotY: 0 });
          for (let i = 0; i < (here ? 34 : 9); i++) tree(x + (rnd() - 0.5) * w * 0.9, z + (rnd() - 0.5) * d * 0.9, 0.8 + rnd() * 0.6);
          continue;
        }
        if (height > 62) {
          const pair = rnd() < 0.55;
          for (const k of pair ? [-1, 1] : [0]) {
            const s = 24 + rnd() * 10;
            put(x + k * w * 0.26, z + (rnd() - 0.5) * 12, s, s * (0.85 + rnd() * 0.3), height * (k > 0 ? 0.55 + rnd() * 0.3 : 1));
          }
          continue;
        }
        // Lots round the edge of the block, faces in line with the pavement, a court inside.
        const across = 2 + Math.floor(rnd() * 2);
        for (const back of [-1, 1]) {
          for (let i = 0; i < across; i++) {
            if (rnd() < 0.07) continue; // a gap site
            const lw = w / across - (rnd() < 0.3 ? 3 : 0.4);
            const ld = d * (0.32 + rnd() * 0.1);
            put(x - w / 2 + (i + 0.5) * (w / across), z + back * (d / 2 - ld / 2), lw, ld, Math.min(height * (0.7 + rnd() * 0.6), 60));
          }
        }
      }
    }
    // Plane trees along both embankments.
    for (let z = FROM * STREET; z < TO * STREET; z += 16) {
      if (BRIDGES.some((b) => Math.abs(b - z) < 14)) continue;
      tree(side * (RIVER_HALF + 5.5), z + rnd() * 3, 0.62 + rnd() * 0.25);
    }
  }
  // Past the last street anybody can make out, a block is one or two plain boxes. Without
  // them the city would stop at a line, which from above is the first thing you see.
  for (let col = -FAR_COLUMNS; col < FAR_COLUMNS; col++) {
    for (let row = -24; row < 32; row++) {
      const side = col < 0 ? -1 : 1;
      const out = col < 0 ? -col - 1 : col;
      if (out < COLUMNS && row >= FROM && row < TO) continue;
      const height = (9 + 22 * rnd() ** 2 + (rnd() < 0.06 ? 45 * rnd() : 0)) * (1.1 - 0.5 * (out / FAR_COLUMNS));
      const half = rnd() < 0.5;
      const w = half ? 44 : 84;
      towers.push({
        x: side * (QUAY + (out + 0.5) * AVENUE + (half ? (rnd() - 0.5) * 50 : 0)), z: (row + 0.5) * STREET,
        w, d: 40 + rnd() * 30, from: 0, to: height, style: height > 34 ? 1 : 2 + Math.round(rnd()), seed: rnd(),
      });
    }
  }
  for (const mid of ISLANDS) {
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      if (Math.abs(Math.sin(a)) < 0.35) continue;
      tree(Math.sin(a) * 30.5, mid + Math.sign(Math.cos(a)) * 30 + Math.cos(a) * 28, 0.5 + rnd() * 0.35);
    }
    for (let i = 0; i < 16; i++) tree((rnd() - 0.5) * 50, mid - 34 - rnd() * 30, 0.3 + rnd() * 0.3);
  }
  // What holds the skids up is what is drawn.
  for (const t of towers.concat(halls)) raise(t.x, t.z, t.w, t.d, t.to);
  for (const z of BRIDGES) for (let x = -QUAY; x <= QUAY; x += 2) raise(x, z, 2, STREET_HALF * 2 + 5, bridgeRise(x) + 0.2);
  raise(0, SIGN.z, SIGN.half * 2 + 4, 5, SIGN.foot + SIGN.tall);
  for (const x of PYLONS) raise(x, BRIDGES[0], 5, 22, 47);
  return { towers, halls, trees, parks, beacons };
}

export const CITY: City = build();

/** Height of a bridge's roadway above the streets, `x` metres from mid-river. */
export function bridgeRise(x: number): number {
  const reach = QUAY - AVENUE_HALF;
  return Math.abs(x) >= reach ? 0 : 6.5 * Math.cos((x / reach) * (Math.PI / 2)) ** 2;
}

/**
 * What drives there, as seen from the side: eight points over the top from the bumper at the
 * front to the one behind, each `[z, y, half the width]` in metres, nose toward +Z. They are
 * the foot and top of the front, then where windscreen, roof, rear window and boot begin, then
 * the top and foot of the back. After them the two axles and the radius of a wheel.
 */
export interface Vehicle {
  readonly profile: readonly (readonly [number, number, number])[];
  readonly axles: readonly [number, number];
  readonly wheel: number;
  /** Of all that is on the road. */
  readonly share: number;
}
export const VEHICLES: readonly Vehicle[] = [
  { profile: [[2.2, 0.3, 0.78], [2.12, 0.74, 0.8], [1.05, 0.96, 0.9], [0.25, 1.42, 0.66], [-0.95, 1.43, 0.66], [-1.75, 1.02, 0.9], [-2.15, 0.98, 0.84], [-2.22, 0.34, 0.8]], axles: [1.34, -1.36], wheel: 0.33, share: 0.44 }, // saloon
  { profile: [[1.95, 0.3, 0.76], [1.88, 0.76, 0.78], [1.0, 0.98, 0.87], [0.3, 1.5, 0.66], [-1.35, 1.5, 0.66], [-1.9, 0.98, 0.87], [-1.96, 0.9, 0.85], [-1.98, 0.34, 0.8]], axles: [1.22, -1.24], wheel: 0.32, share: 0.22 }, // hatchback
  { profile: [[2.3, 0.36, 0.86], [2.22, 0.95, 0.88], [1.25, 1.14, 0.96], [0.55, 1.75, 0.74], [-1.75, 1.74, 0.74], [-2.2, 1.14, 0.95], [-2.27, 1.08, 0.93], [-2.3, 0.4, 0.88]], axles: [1.42, -1.38], wheel: 0.38, share: 0.2 }, // four by four
  { profile: [[2.6, 0.36, 0.92], [2.55, 0.98, 0.94], [2.0, 1.2, 1.0], [1.35, 2.2, 0.88], [-2.6, 2.22, 0.9], [-2.66, 1.2, 1.0], [-2.68, 1.1, 1.0], [-2.7, 0.4, 0.96]], axles: [1.68, -1.62], wheel: 0.35, share: 0.1 }, // van
  { profile: [[5.4, 0.36, 1.22], [5.45, 1.1, 1.25], [5.42, 1.15, 1.26], [5.25, 3.0, 1.16], [-5.25, 3.0, 1.16], [-5.42, 1.15, 1.26], [-5.44, 1.1, 1.25], [-5.4, 0.38, 1.22]], axles: [3.6, -3.3], wheel: 0.48, share: 0.04 }, // bus
];

/** One car's lane: it runs `length` metres from (x, z) along (dx, dz), then starts again. */
export interface Car {
  readonly x: number;
  readonly z: number;
  readonly dx: number;
  readonly dz: number;
  readonly length: number; // m
  readonly offset: number; // m
  readonly speed: number; // m/s
  /** Which of VEHICLES it is. */
  readonly kind: number;
  /** 0..1, its turn to stay at home when there is less traffic. */
  readonly rank: number;
}

/**
 * Along the first few avenues, and over the bridges. A lane has one
 * speed and its cars keep their distance, or they would drive through each other.
 */
type Lane = Omit<Car, 'offset' | 'kind' | 'rank' | 'speed'> & { readonly cars: number };
const LANES: readonly Lane[] = [
  ...BRIDGES.flatMap((z) => [1, -1].map((way): Lane => ({ x: -way * 700, z: z + way * 2.2, dx: way, dz: 0, length: 1400, cars: 12 }))),
  ...[1, -1].flatMap((side) =>
    [20, 9, 6, 4].flatMap((cars, column) =>
      [1, -1].flatMap((way) => [1.8, 5.2].map((lane): Lane => ({ x: side * (QUAY + column * AVENUE) + way * lane, z: 300 - way * 1350, dx: 0, dz: way, length: 2700, cars }))),
    ),
  ),
];
const kindOf = (chance: number): number => {
  let left = chance;
  return VEHICLES.findIndex((v) => (left -= v.share) < 0);
};
export const CARS: readonly Car[] = LANES.flatMap(({ cars, ...lane }, n) =>
  Array.from({ length: cars }, (_, i) => {
    const [a, b, c] = [1.7, 3.1, 4.9].map((k) => hash(n * 53.7 + i * 2.31 + k));
    return { ...lane, offset: ((i + 0.7 * a) / cars) * lane.length, speed: 9 + 7 * hash(n * 7.7), kind: kindOf(b * 0.9999), rank: c };
  }),
);

/** The compound round the pad. */
export const LAMP_RADIUS = 25; // m
export const LAMP_COUNT = 8;
