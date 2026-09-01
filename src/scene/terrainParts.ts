/**
 * Terrain kit: pad-1 scenery, written as data. Same reasoning as
 * `cockpitParts.ts` — a small settlement is boxes, cones and cylinders, and
 * writing it as data costs nothing to download and nothing to decode.
 * Colour only, no textures — matches the stylized golden-hour register
 * `IDEA.md` asks for rather than anything photoreal, and the pale, unlit
 * ground plane it now sits beside.
 *
 * Deliberately clear of the approach: the funnel narrows from 200m to 8m
 * across the last 1.6km before the pad (`sim/approach.ts`, `sim/pad.ts`), so
 * every cluster below sits outside a corridor in front of the pad rather than
 * under the chevron ladder — see `TREES`' exclusion below for where that
 * corridor is enforced precisely.
 */

export type TerrainMaterial =
  | 'wall' | 'wallAlt' | 'roof' | 'roofAlt'
  | 'trunk' | 'foliage'
  | 'fence' | 'lamp';

/**
 * Flat colour, no textures — `Texture atlases` in PROGRESS.md stays
 * unchecked until there is an actual texture to atlas. Picked to read as
 * warm and low-saturation next to `Sky.tsx`'s horizon (`#8e9aa6`) rather than
 * fighting it.
 */
export const COLORS: Record<TerrainMaterial, string> = {
  wall: '#c9b28a',
  wallAlt: '#a8624a',
  roof: '#6b3f34',
  roofAlt: '#4c5560',
  trunk: '#5b4630',
  foliage: '#4f7a3d',
  fence: '#3a3f45',
  lamp: '#d9dce1',
};

/** One primitive in a prefab's own local space, base (y = 0) at the ground. */
export interface Prim {
  readonly mat: TerrainMaterial;
  readonly shape: 'box' | 'cone' | 'cylinder';
  /** box: [width, height, depth]. cone/cylinder: [radius, height, radialSegments]. */
  readonly size: readonly [number, number, number];
  readonly pos: readonly [number, number, number];
  readonly rotY?: number; // rad
}

export interface Prefab {
  readonly id: string;
  readonly prims: readonly Prim[];
}

const DEG = Math.PI / 180;

/**
 * Six building shapes plus one lamp post, each body + roof (or post + head).
 * Cone roofs are 4-sided (a pyramid, not a smooth cone) and rotated 45° so
 * the flat faces roughly track the box footprint below — close enough for
 * background scenery nobody stands directly under.
 */
export const PREFABS: readonly Prefab[] = [
  {
    id: 'cottage',
    prims: [
      { mat: 'wall', shape: 'box', size: [6, 4, 5], pos: [0, 2, 0] },
      { mat: 'roof', shape: 'cone', size: [4.4, 2.2, 4], pos: [0, 5.1, 0], rotY: 45 * DEG },
    ],
  },
  {
    id: 'townhouse',
    prims: [
      { mat: 'wall', shape: 'box', size: [5, 8, 5], pos: [0, 4, 0] },
      { mat: 'roof', shape: 'box', size: [5.4, 0.3, 5.4], pos: [0, 8.15, 0] },
    ],
  },
  {
    id: 'warehouse',
    prims: [
      { mat: 'wallAlt', shape: 'box', size: [16, 5, 9], pos: [0, 2.5, 0] },
      { mat: 'roof', shape: 'box', size: [16.4, 0.3, 9.4], pos: [0, 5.15, 0] },
    ],
  },
  {
    id: 'tower',
    prims: [
      { mat: 'wall', shape: 'cylinder', size: [2, 11, 8], pos: [0, 5.5, 0] },
      { mat: 'roofAlt', shape: 'cone', size: [2.3, 2, 8], pos: [0, 12, 0] },
    ],
  },
  {
    id: 'barn',
    prims: [
      { mat: 'wallAlt', shape: 'box', size: [9, 6, 7], pos: [0, 3, 0] },
      { mat: 'roofAlt', shape: 'cone', size: [6, 3, 4], pos: [0, 7.5, 0], rotY: 45 * DEG },
    ],
  },
  {
    id: 'shed',
    prims: [
      { mat: 'wall', shape: 'box', size: [3, 2.2, 3], pos: [0, 1.1, 0] },
      { mat: 'roof', shape: 'box', size: [3.3, 0.25, 3.3], pos: [0, 2.35, 0] },
    ],
  },
  {
    id: 'lamp',
    prims: [
      { mat: 'lamp', shape: 'cylinder', size: [0.15, 3.2, 6], pos: [0, 1.6, 0] },
      { mat: 'lamp', shape: 'box', size: [0.4, 0.3, 0.4], pos: [0, 3.35, 0] },
    ],
  },
];

export interface Placement {
  readonly prefab: string;
  readonly x: number; // m from the pad centre
  readonly z: number; // m from the pad centre
  readonly rotY: number; // rad
  readonly scale: number;
}

/**
 * Two loose clusters either side of the approach, plus a few pieces behind
 * the pad for depth in the third-person and orbit views. Nothing sits inside
 * |x| < 150 ahead of the pad (z < 100) — that is the chevron ladder's lane.
 */
export const BUILDINGS: readonly Placement[] = [
  // West cluster
  { prefab: 'cottage', x: -320, z: -80, rotY: 20 * DEG, scale: 1 },
  { prefab: 'townhouse', x: -360, z: -20, rotY: -10 * DEG, scale: 1.05 },
  { prefab: 'shed', x: -290, z: -30, rotY: 60 * DEG, scale: 0.9 },
  { prefab: 'cottage', x: -400, z: 40, rotY: 100 * DEG, scale: 0.95 },
  { prefab: 'barn', x: -340, z: 90, rotY: -30 * DEG, scale: 1.1 },
  { prefab: 'warehouse', x: -430, z: -110, rotY: 15 * DEG, scale: 1 },
  { prefab: 'shed', x: -260, z: 60, rotY: 0, scale: 1 },
  // East cluster
  { prefab: 'townhouse', x: 300, z: -60, rotY: 15 * DEG, scale: 1 },
  { prefab: 'cottage', x: 350, z: 10, rotY: -20 * DEG, scale: 1.05 },
  { prefab: 'tower', x: 260, z: 70, rotY: 0, scale: 1 },
  { prefab: 'barn', x: 400, z: -30, rotY: 40 * DEG, scale: 0.95 },
  { prefab: 'shed', x: 320, z: -110, rotY: 70 * DEG, scale: 0.9 },
  { prefab: 'cottage', x: 420, z: 90, rotY: 200 * DEG, scale: 1 },
  // Behind the pad — depth for the orbit/chase view, clear of the approach
  { prefab: 'warehouse', x: -60, z: 260, rotY: 90 * DEG, scale: 1 },
  { prefab: 'townhouse', x: 90, z: 300, rotY: -45 * DEG, scale: 1 },
  { prefab: 'tower', x: 40, z: 380, rotY: 0, scale: 1.1 },
  { prefab: 'cottage', x: -100, z: 340, rotY: 10 * DEG, scale: 1 },
  { prefab: 'shed', x: 140, z: 250, rotY: 30 * DEG, scale: 1 },
];

/** Ring of lamp posts around the pad compound. */
const LAMP_RADIUS = 27; // m — clear of the pad model's own 6.5m safety net
const LAMP_COUNT = 8;
const lamps: Placement[] = [];
for (let i = 0; i < LAMP_COUNT; i++) {
  const a = (i / LAMP_COUNT) * Math.PI * 2;
  lamps.push({ prefab: 'lamp', x: Math.sin(a) * LAMP_RADIUS, z: Math.cos(a) * LAMP_RADIUS, rotY: 0, scale: 1 });
}
export const LAMPS: readonly Placement[] = lamps;

/** Low perimeter fence around the pad compound — a single box shape, no prefab needed. */
export const FENCE_RADIUS = 24; // m
export const FENCE_POST: readonly [number, number, number] = [0.25, 1.1, 0.25];
const FENCE_COUNT = 28;
const fence: { x: number; z: number }[] = [];
for (let i = 0; i < FENCE_COUNT; i++) {
  const a = (i / FENCE_COUNT) * Math.PI * 2;
  fence.push({ x: Math.sin(a) * FENCE_RADIUS, z: Math.cos(a) * FENCE_RADIUS });
}
export const FENCE: readonly { x: number; z: number }[] = fence;

export interface TreeInstance {
  readonly x: number;
  readonly z: number;
  readonly scale: number;
  readonly rotY: number;
}

/** Cheap deterministic scatter — a seeded sine hash, not `Math.random`, so the world is the same on every load. */
function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

const TREE_COUNT = 260;
const trees: TreeInstance[] = [];
for (let i = 0; i < TREE_COUNT; i++) {
  const a = hash(i * 3.1) * Math.PI * 2;
  const r = 120 + hash(i * 7.7) * 780; // 120m..900m from the pad
  const x = Math.sin(a) * r;
  const z = Math.cos(a) * r;
  // The chevron ladder's lane: nothing planted within 150m of the centreline
  // ahead of the pad.
  if (z < 100 && Math.abs(x) < 150) continue;
  // Clear of the pad compound itself (fence at 24m, lamps at 27m).
  if (x * x + z * z < 35 * 35) continue;
  trees.push({ x, z, scale: 0.7 + hash(i * 13.3) * 0.9, rotY: hash(i * 19.9) * Math.PI * 2 });
}
export const TREES: readonly TreeInstance[] = trees;
