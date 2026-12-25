import { useFrame } from '@react-three/fiber';
import { probeFrame, resetProbe, type Probe } from '../sim/quality';
import { useGame, type Tier } from '../store/useGame';
import { frameClock } from './frameClock';

/**
 * Picks a quality tier, silently.
 *
 * Tiers are resolution and nothing else. That is the setting that buys the most on
 * a weak GPU, and the only one that can change without recompiling a shader — a "low"
 * that dropped the post stack would cause the very hitch it was trying to avoid.
 *
 * Changing it still costs one long frame while the buffers are rebuilt, so it only ever
 * happens while nobody can see it: under the start screen, or behind a page that has been
 * opened to read. What is learned in the air waits until then.
 *
 * Two bad windows running, not one: the seconds after start-up are when the browser is
 * busiest with everything else, and one of those cost a capable laptop its sharpness.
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
let settled = false;
let struggling = false;
let strikes = 0;

export function QualityProbe() {
  useFrame(() => {
    const { phase, ready, autoTier, reading } = useGame.getState();
    if (!ready.displays) return;

    if (phase === 'page' && reading && struggling) {
      struggling = false;
      stepDown(autoTier);
      return;
    }
    if (!(phase === 'boot' && !settled) && phase !== 'flying') {
      resetProbe(probe);
      return;
    }
    if (settle > 0) {
      settle -= frameClock.delta;
      return;
    }

    const smooth = probeFrame(probe, frameClock.delta);
    if (smooth === null) return;
    if (phase === 'flying') {
      // The last verdict wins: one busy second should not cost the whole session.
      struggling = !smooth;
    } else if (smooth || autoTier === 'low') settled = true;
    else if (++strikes === STRIKES) stepDown(autoTier);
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
