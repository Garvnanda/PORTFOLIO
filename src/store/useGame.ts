import { create } from 'zustand';
import type { ContextLabel, Phase } from '../sim/context';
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
interface GameState {
  phase: Phase;
  /** Which airport's approach is being flown. Airports 2-4 arrive in Phase 5. */
  airport: number;
  /** The `SPACE — X` prompt, or null when there is nothing to do. */
  prompt: ContextLabel | null;
  /** Last radio line. PLACEHOLDER until the owner writes them in Phase 8. */
  radio: string | null;
  lastGrade: Grade | null;
  /** Which camera the player is flying from. See `scene/views.ts`. */
  view: ViewId;

  setPhase: (phase: Phase) => void;
  setPrompt: (prompt: ContextLabel | null) => void;
  setRadio: (radio: string | null) => void;
  setGrade: (grade: Grade | null) => void;
  setView: (view: ViewId) => void;
}

export const useGame = create<GameState>((set, get) => ({
  // Phase 4 puts `boot` in front of this, with the battery switch and the
  // avionics self-test. Until then the briefing is where a session starts.
  phase: 'briefing',
  airport: 0,
  prompt: null,
  radio: null,
  lastGrade: null,
  // The seat is the premise (see IDEA.md); the other two are there to be
  // discovered, not to be the default.
  view: 'first',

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
}));
