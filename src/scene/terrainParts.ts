/**
 * Terrain kit placement data: where the real Kenney models land around pad 1.
 *
 * **2026-09-02, owner's call — replaces the code-built primitive kit.**
 * "the trees, houses are useless, i want them to be real... not animated."
 * The code-built version (boxes and cones, flat-coloured) was cheap and in
 * budget, but read as a toy next to the EC135's real PBR model. Swapped for
 * Kenney's Nature Kit and City Kit (Suburban) — both CC0, both directly
 * downloadable with no account needed (unlike Sketchfab), both genuinely
 * textured. See `Terrain.tsx` for how they're loaded and placed, and
 * PROGRESS.md for the licence/credit note (CC0 needs none, unlike the
 * CC-BY EC135 and pad).
 *
 * Deliberately clear of the approach: the funnel narrows from 200m to 8m
 * across the last 1.6km before the pad (`sim/approach.ts`, `sim/pad.ts`), so
 * every placement below sits outside a corridor in front of the pad rather
 * than under the chevron ladder.
 */

const DEG = Math.PI / 180;

/** The seven building models this kit ships, `public/models/terrain/buildings/`. */
export const BUILDING_FILES = [
  'building-type-a',
  'building-type-b',
  'building-type-c',
  'building-type-d',
  'building-type-e',
  'building-type-f',
  'building-type-g',
] as const;

/** The six tree models this kit ships, `public/models/terrain/trees/`. */
export const TREE_FILES = [
  'tree_pineTallA',
  'tree_pineRoundB',
  'tree_oak',
  'tree_default',
  'tree_thin',
  'tree_pineDefaultA',
] as const;

export interface Placement {
  readonly file: string;
  readonly x: number; // m from the pad centre
  readonly z: number; // m from the pad centre
  readonly rotY: number; // rad
  readonly scale: number;
}

/**
 * Kept deliberately small — real, detailed models cost far more per
 * instance than the old primitives did (a Kenney house is ~1,000-1,900
 * triangles against the old code-built shed's ~20), and the EC135 alone
 * already spends ~120k of the 150k ceiling. Six buildings, not eighteen —
 * picked to total ~8.5k triangles. See "The terrain kit, take two" in
 * PROGRESS.md for the full budget arithmetic.
 */
export const BUILDINGS: readonly Placement[] = [
  // West cluster
  { file: 'building-type-a', x: -320, z: -80, rotY: 20 * DEG, scale: 1 },
  { file: 'building-type-c', x: -360, z: -20, rotY: -10 * DEG, scale: 1.05 },
  { file: 'building-type-g', x: -290, z: -30, rotY: 60 * DEG, scale: 0.9 },
  // East cluster
  { file: 'building-type-b', x: 300, z: -60, rotY: 15 * DEG, scale: 1 },
  { file: 'building-type-e', x: 350, z: 10, rotY: -20 * DEG, scale: 1.05 },
  { file: 'building-type-f', x: 400, z: -30, rotY: 40 * DEG, scale: 0.95 },
];

/**
 * Scatter, deterministic sine-hash rather than `Math.random` so the world
 * matches on every load. Radius and exclusion match the old kit: the
 * chevron ladder's lane (150m either side of centreline, ahead of the pad)
 * and the pad compound (35m) stay clear.
 */
function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

export interface TreeInstance {
  readonly file: string;
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly rotY: number;
}

const TREE_COUNT = 65; // before exclusion; ~50 survive
const trees: TreeInstance[] = [];
for (let i = 0; i < TREE_COUNT; i++) {
  const a = hash(i * 3.1) * Math.PI * 2;
  const r = 120 + hash(i * 7.7) * 780;
  const x = Math.sin(a) * r;
  const z = Math.cos(a) * r;
  if (z < 100 && Math.abs(x) < 150) continue;
  if (x * x + z * z < 35 * 35) continue;
  trees.push({
    file: TREE_FILES[i % TREE_FILES.length],
    x,
    z,
    scale: 0.8 + hash(i * 13.3) * 0.7,
    rotY: hash(i * 19.9) * Math.PI * 2,
  });
}
export const TREES: readonly TreeInstance[] = trees;

/** Ring of lamp posts and a low fence around the pad compound — kept from
 * the code-built kit; neither was named in the "make it real" feedback, and
 * both are small enough not to read as toylike the way the trees/houses did. */
export const LAMP_RADIUS = 27; // m
export const LAMP_COUNT = 8;
export const FENCE_RADIUS = 24; // m
export const FENCE_COUNT = 28;
export const FENCE_POST: readonly [number, number, number] = [0.25, 1.1, 0.25];
export const LAMP_COLOR = '#d9dce1';
export const FENCE_COLOR = '#3a3f45';
