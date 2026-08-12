import { SIM_KEYS } from '../sim/input';

/**
 * Discoverability instrumentation. Dev-only.
 *
 * IMPLEMENTATION.md's Phase 2 exit criterion is "a stranger flies it with no
 * instructions". That test is real but it cannot be self-administered, and an
 * exit criterion nobody can run is an exit criterion that quietly gets skipped.
 *
 * So it is split. The *stranger* half moves to Phase 4, where the site is
 * deployed at a URL and sharing it costs one message. The half that can be
 * measured alone lives here: on a cold run, does the interface tell you what to
 * do without being explained?
 *
 * Three numbers, read via `window.__coldRun()`:
 *
 *   msToFirstInput  How long the briefing sat there before the player pressed
 *                   the key it was asking for. Long means the prompt is not
 *                   carrying its weight.
 *   rewinds /       R presses against touchdowns. Above 1.0 means the first
 *   touchdowns      approach is not reachable without a retry.
 *   strayKeys       Keys pressed that the sim does not use. Every one is a
 *                   guess the interface invited and then ignored.
 *
 * This measures the interface, not the player. It cannot tell you whether
 * someone enjoyed it — that is what the Phase 4 stranger test is for.
 */

interface ColdRun {
  msToFirstInput: number | null;
  rewinds: number;
  touchdowns: number;
  strayKeys: string[];
}

const startedAt = performance.now();

let msToFirstInput: number | null = null;
let rewinds = 0;
let touchdowns = 0;
const strayKeys = new Set<string>();

function onKeyDown(e: KeyboardEvent): void {
  if (!SIM_KEYS.has(e.code)) {
    strayKeys.add(e.code);
    return;
  }
  msToFirstInput ??= Math.round(performance.now() - startedAt);
  if (e.code === 'KeyR') rewinds += 1;
}

/** Called from the frame loop on `justTouched`. Cheap enough to sit there. */
export function recordTouchdown(): void {
  touchdowns += 1;
}

/** Returns a cleanup function, so HMR does not stack listeners. */
export function initColdRun(): () => void {
  addEventListener('keydown', onKeyDown);
  Object.assign(window, {
    __coldRun: (): ColdRun => ({
      msToFirstInput,
      rewinds,
      touchdowns,
      strayKeys: [...strayKeys],
    }),
  });
  return () => removeEventListener('keydown', onKeyDown);
}
