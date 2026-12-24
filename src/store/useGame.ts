import { create } from 'zustand';
import { wind, windFor, type Weather } from '../sim/conditions';
import type { ContextLabel, Phase } from '../sim/context';
import { startCruise } from '../sim/cruise';
import type { Grade } from '../sim/grading';
import { resetLook } from '../sim/look';
import type { ViewId } from '../scene/views';

/**
 * Discrete state only — the things that change a handful of times per session.
 *
 * Nothing here updates per frame. Speed, altitude and attitude live in the
 * mutable `flight` object and are read through refs; putting them in here would
 * re-render React sixty times a second and cost the framerate permanently.
 *
 * Written from inside the frame loop via `useGame.getState()`, which does not
 * subscribe and does not re-render. Setters guard against no-op writes so that
 * calling them every frame is harmless.
 */

/** What the self-test waits on, in the order it reports. See `ui/Boot.tsx`. */
export const BOOT_STAGES = ['airframe', 'site', 'terrain', 'audio', 'displays'] as const;
export type BootStage = (typeof BOOT_STAGES)[number];

export type Tier = 'high' | 'medium' | 'low';

interface GameState {
  phase: Phase;
  /** Which pad's approach is being flown, 0-3. */
  pad: number;
  /** Where the cruise is going. Equal to `pad` outside of one. */
  nextPad: number;
  weather: Weather;
  /** The `SPACE — X` prompt, or null when there is nothing to do. */
  prompt: ContextLabel | null;
  /** True once the aircraft has flown past the pad and wants the way back. */
  lost: boolean;
  /** Landing verdict. Stays up until the next approach. */
  radio: string | null;
  /** Subtitle for whatever was just said. Clears itself. */
  caption: string | null;
  lastGrade: Grade | null;
  /** This landing's chapter has been opened, so the prompt moves on to DEPART. */
  chapterRead: boolean;
  /** Which camera the player is flying from. See `scene/views.ts`. */
  view: ViewId;
  /** The overhead panel is open, which also holds the aircraft still. */
  overhead: boolean;
  /** The camera has arrived at the display and the chapter's page is up. */
  reading: boolean;
  ready: Record<BootStage, boolean>;
  /** Measured, not chosen. Used while the quality setting is on auto. */
  autoTier: Tier;

  setPhase: (phase: Phase) => void;
  setPrompt: (prompt: ContextLabel | null) => void;
  setLost: (lost: boolean) => void;
  setRadio: (radio: string | null) => void;
  setGrade: (grade: Grade | null) => void;
  setView: (view: ViewId) => void;
  setOverhead: (overhead: boolean) => void;
  setWeather: (weather: Weather) => void;
  markReady: (stage: BootStage) => void;
  say: (text: string, ms: number) => void;
  depart: (pad: number) => void;
  /** Called mid-cloud, where nobody can see the world being re-dressed. */
  arrive: () => void;
}

let captionTimer: ReturnType<typeof setTimeout> | undefined;

export const useGame = create<GameState>((set, get) => ({
  phase: 'boot',
  pad: 0,
  nextPad: 0,
  weather: 'forecast',
  prompt: null,
  lost: false,
  radio: null,
  caption: null,
  lastGrade: null,
  chapterRead: false,
  // The seat is the premise (see IDEA.md); the other two are there to be
  // discovered, not to be the default.
  view: 'first',
  overhead: false,
  reading: false,
  ready: { airframe: false, site: false, terrain: false, audio: false, displays: false },
  autoTier: 'high',

  setPhase: (phase) => {
    if (get().phase !== phase) set({ phase });
  },
  setPrompt: (prompt) => {
    if (get().prompt !== prompt) set({ prompt });
  },
  setLost: (lost) => {
    if (get().lost !== lost) set({ lost });
  },
  setRadio: (radio) => {
    if (get().radio !== radio) set({ radio });
  },
  setGrade: (lastGrade) => set({ lastGrade }),
  setView: (view) => {
    if (get().view === view) return;
    // A view change is a new place to be looking from, so the accumulated
    // drag-look goes with the old one.
    resetLook();
    set({ view });
  },
  setOverhead: (overhead) => set({ overhead }),
  setWeather: (weather) => set({ weather }),
  markReady: (stage) => {
    if (!get().ready[stage]) set({ ready: { ...get().ready, [stage]: true } });
  },
  say: (caption, ms) => {
    clearTimeout(captionTimer);
    set({ caption });
    captionTimer = setTimeout(() => set({ caption: null }), ms);
  },
  depart: (nextPad) => {
    startCruise();
    set({ phase: 'cruise', nextPad, radio: null, lastGrade: null, chapterRead: false, prompt: null });
  },
  arrive: () => {
    const { nextPad, weather } = get();
    wind.x = windFor(nextPad, weather);
    set({ pad: nextPad });
  },
}));
