/**
 * Where things stand around the pads. What they look like is `Terrain.tsx`.
 *
 * Deliberately clear of the approach: the funnel narrows from 200m to 8m across the last
 * 1.6km before the pad (`sim/approach.ts`), so every placement sits outside a corridor in
 * front of the pad rather than under the chevron ladder.
 */
import { hash } from './meshKit';

const DEG = Math.PI / 180;

/** Footprint of a house. The lit windows of PadLights are placed on it. */
export const HOUSE_W = 10; // m
export const HOUSE_D = 7; // m

export interface Placement {
  readonly x: number; // m from the pad centre
  readonly z: number; // m from the pad centre
  readonly rotY: number; // rad
  readonly scale: number;
}

export interface Building extends Placement {
  readonly kind: 'house' | 'barn';
}

export interface Layout {
  readonly buildings: readonly Building[];
  readonly trees: readonly Placement[];
}

const TREE_COUNT = 620;
const BUILDING_COUNT = 6;
const WOODS = 23;

/**
 * Keeps scenery out of the chevrons' lane and off the compound. The funnel is 8m
 * wide at the pad and 200m at range, so the clear lane widens with distance too.
 */
function isClear(x: number, z: number): boolean {
  if (x * x + z * z < 60 * 60) return false;
  return z > 90 || Math.abs(x) > 48 + Math.max(-z, 0) * 0.1;
}

function buildLayout(pad: number): Layout {
  const seed = pad * 1000 + 1;

  // Two hamlets, one either side of the approach, near enough to read as houses.
  const buildings: Building[] = [];
  for (let i = 0; i < BUILDING_COUNT; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const step = Math.floor(i / 2);
    buildings.push({
      kind: (i + pad) % 3 === 2 ? 'barn' : 'house',
      x: side * (112 + hash(seed + side * 7) * 40 + (step % 2) * 22),
      z: -85 + hash(seed + side * 13) * 70 + step * 27,
      rotY: (hash(seed + i * 3.3) - 0.5) * 0.7 + (side > 0 ? -90 : 90) * DEG,
      scale: 0.95 + hash(seed + i * 5.1) * 0.15,
    });
  }

  // Woods rather than an even scatter: trees at uniform spacing read as noise.
  const trees: Placement[] = [];
  for (let i = 0; trees.length < TREE_COUNT; i++) {
    const wood = i % WOODS;
    const woodAngle = hash(seed + wood * 3.7) * Math.PI * 2;
    const woodRadius = 110 + hash(seed + wood * 9.1) * 520;
    const a = hash(seed + i * 1.31) * Math.PI * 2;
    const r = Math.sqrt(hash(seed + i * 2.17)) * 62;
    const x = Math.sin(woodAngle) * woodRadius + Math.sin(a) * r;
    const z = Math.cos(woodAngle) * woodRadius + Math.cos(a) * r;
    const nearHouse = buildings.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < 15 * 15);
    if (!isClear(x, z) || nearHouse) continue;
    trees.push({
      x,
      z,
      scale: 0.75 + hash(seed + i * 4.3) * 0.7,
      rotY: hash(seed + i * 5.9) * Math.PI * 2,
    });
  }
  return { buildings, trees };
}

/** Built up front: the swap happens mid-cruise, which is no time for a loop like that. */
const LAYOUTS: readonly Layout[] = [0, 1, 2, 3].map(buildLayout);
export const layoutFor = (pad: number): Layout => LAYOUTS[pad];

/** The compound's lamp posts and fence. */
export const LAMP_RADIUS = 27; // m
export const LAMP_COUNT = 8;
export const FENCE_RADIUS = 24; // m
export const FENCE_COUNT = 28;
export const FENCE_POST: readonly [number, number, number] = [0.25, 1.1, 0.25];
export const LAMP_COLOR = '#4a4e52';
export const FENCE_COLOR = '#17191b';
