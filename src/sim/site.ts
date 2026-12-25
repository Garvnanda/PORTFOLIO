import { DECK_RADIUS, PADS } from './pad';

/**
 * The lie of the land: a river between two banks of streets, with an island in it for each
 * of the two pads that stand in the water, and the roofs.
 *
 * `scene/` draws from these numbers, so where the water is and where the skids stop agree.
 */
export const RIVER_HALF = 72; // m from the centre line to either bank
export const WATER_LEVEL = -2.4; // m, below the streets

/** A lozenge with round ends. `reach` is how far its straight sides run either way. */
export const ISLAND = { half: 34, reach: 38 } as const; // m
/** Along the river, where each island has its middle. */
export const ISLANDS: readonly number[] = PADS.filter((p) => p.x === 0).map((p) => p.z); // m

/** m outside the nearest island's shore; negative on it. */
export function fromIsland(x: number, z: number): number {
  let nearest = Infinity;
  for (let i = 0; i < ISLANDS.length; i++) {
    const along = Math.max(Math.abs(z - ISLANDS[i]) - ISLAND.reach, 0);
    nearest = Math.min(nearest, Math.sqrt(x * x + along * along) - ISLAND.half);
  }
  return nearest;
}

export const isWater = (x: number, z: number): boolean => Math.abs(x) < RIVER_HALF && fromIsland(x, z) > 0;

/** How far from the middle of town anybody can fly, and how high. */
export const TOWN = { x: 0, z: 288, radius: 620, ceiling: 300 } as const; // m

/**
 * Heights of the roofs, as a grid over the part of the city that can be flown over. The
 * buildings are `scene/city.ts`, which calls `raise` for each as it puts it up: with no city
 * there are simply no roofs, which is how the tests of the flight model want it.
 */
export const CELL = 2; // m
const ACROSS = Math.ceil((TOWN.radius * 2) / CELL) + 40;
const roofs = new Float32Array(ACROSS * ACROSS);
const column = (x: number): number => Math.floor((x - TOWN.x) / CELL) + ACROSS / 2;
const row = (z: number): number => Math.floor((z - TOWN.z) / CELL) + ACROSS / 2;

/** m, the top of whatever is built at a point, or 0. */
export function roofAt(x: number, z: number): number {
  const c = column(x);
  const r = row(z);
  return c < 0 || r < 0 || c >= ACROSS || r >= ACROSS ? 0 : roofs[r * ACROSS + c];
}

export function raise(x: number, z: number, w: number, d: number, top: number): void {
  const [c0, c1] = [Math.max(column(x - w / 2), 0), Math.min(column(x + w / 2), ACROSS - 1)];
  const [r0, r1] = [Math.max(row(z - d / 2), 0), Math.min(row(z + d / 2), ACROSS - 1)];
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) roofs[r * ACROSS + c] = Math.max(roofs[r * ACROSS + c], top);
}

/**
 * How high the surface is beneath a point: a deck, a roof, the river or the street. All of
 * them hold the aircraft up, because there is no fail state.
 */
export function groundHeight(x: number, z: number): number {
  for (let i = 0; i < PADS.length; i++) {
    const dx = x - PADS[i].x;
    const dz = z - PADS[i].z;
    if (dx * dx + dz * dz <= DECK_RADIUS * DECK_RADIUS) return PADS[i].elevation;
  }
  const roof = roofAt(x, z);
  return roof > 0 ? roof : isWater(x, z) ? WATER_LEVEL : 0;
}
