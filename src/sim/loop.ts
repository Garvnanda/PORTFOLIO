/**
 * Fixed timestep accumulator. Physics runs at exactly 60Hz whatever the display
 * is doing, so a 144Hz monitor and a 50fps laptop produce identical flight.
 * This eliminates most micro-jitter on its own — nothing else in the project
 * steps time.
 */
const STEP = 1 / 60; // s

/**
 * A tab-away, a breakpoint, or a GC pause hands us a delta of several seconds.
 * Without this clamp the accumulator would run hundreds of steps in one frame,
 * freeze, and teleport the aircraft. Capped at 3 steps of catch-up: falling
 * behind in slow motion beats a stall.
 */
const MAX_DELTA = 0.05; // s

let accumulator = 0;

/**
 * Runs as many fixed steps as the elapsed time has earned.
 * @returns alpha in [0, 1) — how far between the last two steps the render
 * should interpolate. Ignoring it is what makes 60Hz physics look juddery on a
 * 144Hz display.
 */
export function advance(delta: number, step: (dt: number) => void): number {
  accumulator += Math.min(delta, MAX_DELTA);
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  return accumulator / STEP;
}

/** Drop banked time. Call on rewind, so the reset doesn't get stepped forward. */
export function resetLoop(): void {
  accumulator = 0;
}
