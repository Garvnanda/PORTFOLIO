import { BUILT, type Colour } from './built.ts';
import { COLOURS } from './content/portfolio.ts';

/**
 * All the colours the site has. The hour of the day is a pair of them, and everything that is
 * not the city itself is painted in the pair that is up: the start screen, the loader, the
 * pages, the buttons, the screens in the cockpit, the boards on the terminals and the decks.
 * They are the colours of metals, and quiet: steel by day, copper at dusk, graphite at night.
 * What is written on them is paper or ink, and yellow is one card in three and the way to go.
 *
 * `index.html` has the same in CSS, where it can be read before any of this has arrived: `built.ts`
 * puts it there, and has what each was before the owner changed it.
 */
const NOW: Readonly<Record<Colour, string>> = { ...BUILT, ...COLOURS };
export const HOURS = {
  day: { side: NOW.daySide, middle: NOW.dayMiddle, paint: 'SILVER' },
  dusk: { side: NOW.duskSide, middle: NOW.duskMiddle, paint: 'COPPER' },
  night: { side: NOW.nightSide, middle: NOW.nightMiddle, paint: 'GUNMETAL' },
} as const;
export type Hour = keyof typeof HOURS;
export const { paper: PAPER, ink: INK, slate: SLATE, sun: SUN } = NOW;

/** How light it is, as WCAG has it. */
const light = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** 1 is the same colour twice, 21 is black on white. Text wants 4.5, and large letters 3. */
export const contrast = (a: string, b: string): number => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

const CARDS = [[PAPER, INK], [SLATE, PAPER], [SUN, INK]] as const;
/** What a project's card is made of, and what is written on it. They hang in a ring, so the last is next to the first. `.card` in `index.css` counts the same way. */
export const cardOf = (i: number, of: number): readonly [string, string] => CARDS[i > 0 && i === of - 1 && i % 3 === 0 ? 1 : i % 3];

/** The page takes the colours of that hour, and the browser's own edge with it. */
export function showHour(time: Hour): void {
  document.documentElement.dataset.hour = time;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', HOURS[time].side);
}
