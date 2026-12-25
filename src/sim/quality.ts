/**
 * Decides whether a machine is keeping up. Pure, so the judgement can be tested without a
 * GPU; `scene/QualityProbe.tsx` feeds it frames and acts on the answer.
 *
 * It counts late frames rather than averaging. A 144Hz display that alternates between two
 * and three refreshes averages a respectable 57fps and looks like judder throughout.
 */
export interface Probe {
  frames: number;
  late: number;
  elapsed: number; // s
}

export const PROBE_WINDOW = 1; // s

/** Longer than one 60Hz refresh, with room for timestamp noise. */
const LATE = 0.0185; // s
/** More than this share of late frames is visible. */
const LATE_SHARE = 0.1;
/** A frame this long is a tab switch or a debugger, not a slow GPU. */
const IGNORE_ABOVE = 0.25; // s

/** Two refreshes of a quick display, or one of an ordinary one: never fewer than 57 frames a second. */
const SLOWEST = 0.0175; // s
/** Of the time there is. The cost is the processor and then the graphics chip, which at other times overlap. */
const SHARE = 0.95;

/** The most refreshes of a display one frame may be up for. @param refresh s */
export const mostRefreshes = (refresh: number): number => Math.max(Math.floor(SLOWEST / refresh), 1);

/**
 * How many refreshes to show each frame for, or null if it cannot be drawn in as many as there may be.
 *
 * Always the same number, and not as soon as each is done: on a 144 Hz display a frame that takes
 * 12 ms came after one refresh, or two, or three, in no order, and that looks worse than 72 a second does.
 *
 * @param cost s, to draw one. @param refresh s, of the display.
 */
export function paceFor(cost: number, refresh: number): number | null {
  for (let n = 1; n <= mostRefreshes(refresh); n++) if (cost <= n * refresh * SHARE) return n;
  return null;
}

export function resetProbe(p: Probe): void {
  p.frames = 0;
  p.late = 0;
  p.elapsed = 0;
}

/** Adds one frame. Null until a full window has been seen, then true if it was smooth. */
export function probeFrame(p: Probe, delta: number): boolean | null {
  if (delta <= 0 || delta > IGNORE_ABOVE) return null;
  p.frames++;
  p.elapsed += delta;
  if (delta > LATE) p.late++;
  if (p.elapsed < PROBE_WINDOW) return null;
  const smooth = p.late / p.frames <= LATE_SHARE;
  resetProbe(p);
  return smooth;
}
