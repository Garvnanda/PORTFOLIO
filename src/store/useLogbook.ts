import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { PAD_CONDITIONS } from '../sim/conditions';
import { safeStorage } from './persistence';

/** What this browser remembers: landings flown, best score per pad, stamps. */
export interface Logbook {
  flights: number;
  /** Best score per pad, null until it has been landed at. */
  best: (number | null)[];
  /** A pad is stamped once its chapter has been read. */
  stamps: boolean[];
}

const PADS = PAD_CONDITIONS.length;
const empty = (): Logbook => ({
  flights: 0,
  best: Array.from({ length: PADS }, () => null),
  stamps: Array.from({ length: PADS }, () => false),
});

const isScore = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;

export function readLogbook(saved: unknown): Logbook {
  const book = empty();
  if (typeof saved !== 'object' || saved === null) return book;
  const s = saved as Record<string, unknown>;
  if (typeof s.flights === 'number' && s.flights > 0) book.flights = Math.floor(s.flights);
  for (let i = 0; i < PADS; i++) {
    const best: unknown = Array.isArray(s.best) ? s.best[i] : null;
    if (isScore(best)) book.best[i] = best;
    book.stamps[i] = Array.isArray(s.stamps) && s.stamps[i] === true;
  }
  return book;
}

export function withLanding(book: Logbook, pad: number, score: number): Logbook {
  const previous = book.best[pad];
  return {
    ...book,
    flights: book.flights + 1,
    best: book.best.map((b, i) => (i === pad ? Math.max(previous ?? 0, score) : b)),
  };
}

export const useLogbook = create<Logbook>()(
  persist((): Logbook => empty(), {
    name: 'flight-logbook',
    storage: createJSONStorage(() => safeStorage),
    merge: (saved) => readLogbook(saved),
  }),
);

export const logLanding = (pad: number, score: number): void => {
  useLogbook.setState((book) => withLanding(book, pad, score));
};

export const stamp = (pad: number): void => {
  useLogbook.setState((book) => ({ stamps: book.stamps.map((s, i) => s || i === pad) }));
};
