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
