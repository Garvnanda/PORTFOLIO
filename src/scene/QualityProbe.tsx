import { useEffect } from 'react';
import { advance, useFrame, useThree } from '@react-three/fiber';
import { mostRefreshes, paceFor, probeFrame, resetProbe, type Probe } from '../sim/quality';
import { useGame, type Tier } from '../store/useGame';
import { useSettings } from '../store/useSettings';
import { frameClock, runFrames } from './frameClock';

/**
 * Picks a quality tier, silently.
 *
 * Tiers are resolution and nothing else. That is the setting that buys the most on
 * a weak GPU, and the only one that can change without recompiling a shader — a "low"
 * that dropped the post stack would cause the very hitch it was trying to avoid.
 *
 * Changing it costs one frame of about 35 ms while the buffers are rebuilt, so it is settled
 * behind the loader: `fit` has a few frames drawn to the end, and steps down until one fits.
 * What `QualityProbe` does after that is for a machine that has become slower since, on a flat
 * battery for one. That hitch is the better bargain than every other frame late.
 *
 * It only ever steps down. A resolution that hunts back and forth is worse than either
 * end of it.
 */
export const TIER_DPR: Record<Tier, number> = { high: 1.5, medium: 1, low: 0.85 };

/** Ceiling on what a large screen can ask for, or its buffers alone outgrow the budget. */
const MAX_PIXELS = 3.2e6;

export function dprFor(tier: Tier): number {
  const area = window.innerWidth * window.innerHeight;
  return Math.min(window.devicePixelRatio, TIER_DPR[tier], Math.sqrt(MAX_PIXELS / area));
}

/** Let the frames spent rebuilding buffers go by before judging the new size. */
const SETTLE = 0.4; // s
const STRIKES = 2;

const probe: Probe = { frames: 0, late: 0, elapsed: 0 };
let settle = SETTLE;
let strikes = 0;

// --- Behind the loader

const LOOKS = 7; // frames
/** The first ones still have the last size, or the last view, in them. */
const SKIPPED = 2;

const took = new Float32Array(LOOKS); // s
const _pixel = new Uint8Array(4);
let looks = LOOKS;
let began = 0; // ms

/**
 * Called with the heaviest view there is on the screen.
 * @param refresh s, of the display. @returns how many of them each frame is to be up for.
 */
export async function fit(refresh: number, frame: () => Promise<number>): Promise<number> {
  for (;;) {
    looks = 0;
    while (looks < LOOKS) await frame();
    const pace = paceFor(took.slice(SKIPPED).sort()[(LOOKS - SKIPPED) >> 1], refresh);
    const { autoTier } = useGame.getState();
    // What somebody has set by hand stays as they set it.
    if (pace !== null || autoTier === 'low' || useSettings.getState().quality !== 'auto') return pace ?? mostRefreshes(refresh);
    stepDown(autoTier);
  }
}

export function QualityProbe() {
  useEffect(() => runFrames(advance), []);
  // A canvas that changes size is empty until something is drawn, and the browser may show that.
  const size = useThree((s) => s.viewport.dpr);
  useEffect(() => advance(performance.now() / 1000), [size]);
  useFrame(() => {
    began = performance.now();
  }, -1);
  // After the picture is drawn. Reading any of it back waits until it really is.
  useFrame(({ gl }) => {
    if (looks >= LOOKS) return;
    const context = gl.getContext();
    gl.setRenderTarget(null);
    context.readPixels(0, 0, 1, 1, context.RGBA, context.UNSIGNED_BYTE, _pixel);
    took[looks++] = (performance.now() - began) / 1000;
  }, 2);
  useFrame(() => {
    const { phase, ready, autoTier } = useGame.getState();
    if (!ready.displays) return;

    // Not beside a page: what is drawn there is still, and scrolling is what it would be judging.
    if (phase === 'page' || phase === 'boot') {
      resetProbe(probe);
      return;
    }
    if (settle > 0) {
      settle -= frameClock.delta;
      return;
    }

    const smooth = probeFrame(probe, frameClock.delta);
    if (smooth === null) return;
    if (smooth || autoTier === 'low') {
      // One busy second should not cost the whole session.
      strikes = 0;
    } else if (++strikes === STRIKES) stepDown(autoTier);
  });
  return null;
}

function stepDown(from: Tier): void {
  settle = SETTLE;
  strikes = 0;
  // On a screen with one pixel to a pixel the middle tier is the top one: a step that changes nothing.
  if (from !== 'low') useGame.setState(from === 'high' && dprFor('medium') < dprFor('high') ? MEDIUM : LOW);
}

const MEDIUM = { autoTier: 'medium' } as const;
const LOW = { autoTier: 'low' } as const;
