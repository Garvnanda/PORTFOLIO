import { create } from 'zustand';
import { SECTIONS, type SectionId } from '../content/portfolio';
import type { ContextLabel, Phase } from '../sim/context';
import type { Grade } from '../sim/grading';
import { resetLook } from '../sim/look';
import type { CameraId, ViewId } from '../scene/views';
import { ENTRIES, sectionAt } from './library';
import { markRead } from './useLogbook';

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
  /** Which of the four places the aircraft is at, or on its way to. */
  pad: number;
  /** Standing on its deck. */
  onPad: boolean;
  /** The `SPACE — X` prompt, or null when there is nothing to do. */
  prompt: ContextLabel | null;
  /** Landing verdict. Stays up until the next flight. */
  radio: string | null;
  /** Subtitle for whatever was just said. Clears itself. */
  caption: string | null;
  /** The last thing said, for whoever missed it. */
  lastCaption: string | null;
  lastGrade: Grade | null;
  /** What is kept here has been opened since landing, so the prompt moves on to the next place. */
  stopRead: boolean;
  /** What the main display is showing: a section, and which of its entries. */
  section: SectionId;
  item: number;
  /** Which camera it is being seen from right now. See `scene/views.ts`. */
  view: CameraId;
  /** The one the visitor picked, or null for whichever shows best what is happening. */
  chosen: ViewId | null;
  /** Rings flown through on this flight, and how many there are. Each one puts up a line of what is kept there. */
  caught: number;
  rings: number;
  /** The settings are open, which also holds the aircraft still. */
  overhead: boolean;
  /** The camera has arrived at the display and the page is up. */
  reading: boolean;
  ready: Record<BootStage, boolean>;
  /** Measured, not chosen. Used while the quality setting is on auto. */
  autoTier: Tier;

  setPhase: (phase: Phase) => void;
  setPrompt: (prompt: ContextLabel | null) => void;
  setRadio: (radio: string | null) => void;
  setGrade: (grade: Grade | null) => void;
  setView: (view: CameraId) => void;
  choose: (view: ViewId | null) => void;
  setRings: (rings: number) => void;
  catchRing: () => void;
  setOverhead: (overhead: boolean) => void;
  markReady: (stage: BootStage) => void;
  say: (text: string, ms: number) => void;
  /** Puts a section on the main display without going in to read it. */
  show: (section: SectionId, item?: number) => void;
  /**
   * Goes in to read one, from whatever is happening. The aircraft goes with it, behind the
   * page: whoever closes it is standing at the place it belongs to. See `CameraRig`.
   */
  open: (section?: SectionId, item?: number) => void;
  close: () => void;
  /** It has come down: on one of the four pads, or, for -1, on something else. */
  land: (at: number) => void;
  /** Sets off for one of the places. The flying is `CameraRig`'s. */
  depart: (pad: number) => void;
}

let captionTimer: ReturnType<typeof setTimeout> | undefined;

export const useGame = create<GameState>((set, get) => ({
  phase: 'boot',
  pad: 0,
  onPad: true,
  prompt: null,
  radio: null,
  caption: null,
  lastCaption: null,
  lastGrade: null,
  stopRead: false,
  section: 'about',
  item: 0,
  // The seat is the premise (see IDEA.md); the other two are there to be
  // discovered, not to be the default.
  view: 'first',
  chosen: null,
  caught: 0,
  rings: 0,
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
  choose: (chosen) => {
    set({ chosen });
    if (chosen) get().setView(chosen);
  },
  setRings: (rings) => {
    if (get().rings !== rings) set({ rings });
  },
  catchRing: () => set((s) => ({ caught: s.caught + 1 })),
  setOverhead: (overhead) => set({ overhead }),
  markReady: (stage) => {
    if (!get().ready[stage]) set({ ready: { ...get().ready, [stage]: true } });
  },
  say: (caption, ms) => {
    clearTimeout(captionTimer);
    set({ caption, lastCaption: caption });
    captionTimer = setTimeout(() => set({ caption: null }), ms);
  },
  show: (section, item = 0) => {
    const at = Math.min(item, ENTRIES[section].length - 1);
    if (get().section !== section || get().item !== at) set({ section, item: at });
  },
  open: (section = get().section, item = section === get().section ? get().item : 0) => {
    const { phase, show } = get();
    if (phase === 'boot') return;
    show(section, item);
    markRead(section);
    set({ overhead: false, stopRead: true, onPad: true, pad: SECTIONS.find((s) => s.id === section)!.pad, radio: null });
    if (phase === 'page') return;
    // It is read in the cockpit, looking straight at the screen, wherever the visitor was.
    resetLook();
    set({ phase: 'page', view: 'first', prompt: null, reading: false });
  },
  close: () => {
    if (get().phase === 'page') set({ phase: 'landed', reading: false });
  },
  land: (at) => {
    const { pad, stopRead } = get();
    // Whichever of the four it is: that is where they are now, and what they can read.
    if (at >= 0) get().show(sectionAt(at).id);
    set({ phase: 'landed', onPad: at >= 0, pad: at >= 0 ? at : pad, stopRead: stopRead && at === pad });
  },
  depart: (pad) => {
    get().show(sectionAt(pad).id);
    set({ phase: 'flying', pad, onPad: false, radio: null, lastGrade: null, stopRead: false, prompt: null, caught: 0, rings: 0 });
  },
}));
