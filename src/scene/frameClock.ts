/**
 * Seconds between the frame being drawn and the one before it, by the display's clock.
 *
 * R3F's own `delta` is read when its callback happens to run, a few milliseconds early or
 * late depending on what else the browser was doing. Motion stepped by that number wobbles
 * even when every frame is on time. `document.timeline` holds the frame's own timestamp,
 * which lands exactly on the display's refresh.
 */
export const frameClock = {
  delta: 0, // s
  /** s, the least there has to be between two frames: see `paceFor`, in `sim/quality.ts`. */
  gap: 0,
};

let last = -1;

/** Once a frame, before anything reads `delta`. Called by `Lighting`, which runs first. */
export function tickFrameClock(fallback: number): void {
  const now = document.timeline.currentTime;
  if (typeof now !== 'number') {
    frameClock.delta = fallback;
    return;
  }
  // The first frame has nothing to measure from.
  frameClock.delta = last < 0 ? 0 : Math.max(0, (now - last) / 1000);
  last = now;
}

/** In place of R3F's own loop, which draws at every refresh it can. @returns what stops it. */
export function runFrames(draw: (seconds: number) => void): () => void {
  let drawn = -Infinity; // ms
  let id = requestAnimationFrame(function next(now) {
    id = requestAnimationFrame(next);
    if (now - drawn < frameClock.gap * 1000) return;
    drawn = now;
    draw(now / 1000);
  });
  return () => cancelAnimationFrame(id);
}
