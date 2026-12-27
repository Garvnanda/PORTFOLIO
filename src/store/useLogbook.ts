import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { CONTROLS } from '../content/cockpit';
import { SECTIONS, type SectionId } from '../content/portfolio';
import { PADS as PLACES } from '../sim/pad';
import { safeStorage } from './persistence';

/** What this browser remembers: what has been read, landings flown by hand, and what in the cockpit has been tried. */
export interface Logbook {
  flights: number;
  /** Best score per pad, null until it has been landed at. */
  best: (number | null)[];
  /**
   * Which sections have been opened, in the order of SECTIONS.
   * ponytail: by number, so when the owner puts sections of their own in another order, a visitor who comes back can find the
   * wrong one of those marked as read. By id if that ever matters.
   */
  read: boolean[];
  /** Every control that has been worked at least once, by number, in the order they were found. */
  tried: readonly number[];
}

const PADS = PLACES.length;
const empty = (): Logbook => ({
  flights: 0,
  best: Array.from({ length: PADS }, () => null),
  read: SECTIONS.map(() => false),
  tried: [],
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
  }
  if (Array.isArray(s.tried)) book.tried = [...new Set(s.tried as unknown[])].filter((id): id is number => typeof id === 'number' && id in CONTROLS);
  book.read = book.read.map((_, i) => Array.isArray(s.read) && s.read[i] === true);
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
    // The sections have changed places, and what has been read is kept by number.
    version: 2,
    migrate: (saved) => ({ ...readLogbook(saved), read: empty().read }),
  }),
);

export const logLanding = (pad: number, score: number): void => {
  useLogbook.setState((book) => withLanding(book, pad, score));
};

/** @returns how many there have been by now, or 0 if this one had been tried before. */
export function markTried(id: number): number {
  const { tried } = useLogbook.getState();
  if (tried.includes(id)) return 0;
  useLogbook.setState({ tried: [...tried, id] });
  return tried.length + 1;
}

const placeOf = (id: SectionId): number => SECTIONS.findIndex((s) => s.id === id);
export const hasRead = (book: Logbook, id: SectionId): boolean => book.read[placeOf(id)];
/** Everything at one place is on one page, so it is read together. */
export const markRead = (id: SectionId): void => {
  if (hasRead(useLogbook.getState(), id)) return;
  const { pad } = SECTIONS[placeOf(id)];
  useLogbook.setState((book) => ({ read: book.read.map((r, i) => r || SECTIONS[i].pad === pad) }));
};

/** The pad to go to from `pad`: the next one with something unread, or simply the next. */
export function nextStop(book: Logbook, pad: number): number {
  for (let i = 1; i < PADS; i++) {
    const at = (pad + i) % PADS;
    if (!hasRead(book, SECTIONS.find((s) => s.pad === at)!.id)) return at;
  }
  return (pad + 1) % PADS;
}
