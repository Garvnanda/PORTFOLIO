import { useControls } from 'leva';

/**
 * Tuning panel. Phase 1 binds the seven flight constants from `sim/flightModel`
 * here — tuning them by feel is the actual work of that phase.
 *
 * ponytail: the hook always runs so it stays unconditional; only the panel UI is
 * gated on DEV (see Dev.tsx). Phase 4 strips leva and r3f-perf from the
 * production bundle properly — until then they ship.
 *
 * Lives in its own file so Dev.tsx exports only components and React Fast
 * Refresh keeps working.
 */
export function useDevControls() {
  return useControls({ showGrid: true });
}
