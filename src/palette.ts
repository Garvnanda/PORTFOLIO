import type { Time } from './store/useSettings';

/**
 * All the colours the site has. The hour of the day is a pair of them, and everything that is
 * not the city itself is painted in the pair that is up: the start screen, the loader, the
 * pages, the buttons, the screens in the cockpit, the boards on the terminals and the decks.
 * They are the colours of metals, and quiet: steel by day, copper at dusk, graphite at night.
 * What is written on them is paper or ink, and yellow is one card in three and the way to go.
 *
 * `index.html` says the same in CSS, where it can be read before any of this has arrived. A
 * test holds the two together.
 */
export const HOURS: Readonly<Record<Time, { readonly side: string; readonly middle: string; readonly paint: string }>> = {
  day: { side: '#36444e', middle: '#73889a', paint: 'SILVER' },
  dusk: { side: '#33282a', middle: '#8d6558', paint: 'COPPER' },
  night: { side: '#121417', middle: '#41464e', paint: 'GUNMETAL' },
};
export const PAPER = '#f4f1ea';
export const INK = '#14120f';
export const SLATE = '#282b31';
export const SUN = '#ffc81e';

const CARDS = [[PAPER, INK], [SLATE, PAPER], [SUN, INK]] as const;
/** What a project's card is made of, and what is written on it. They hang in a ring, so the last is next to the first. `.card` in `index.css` counts the same way. */
export const cardOf = (i: number, of: number): readonly [string, string] => CARDS[i > 0 && i === of - 1 && i % 3 === 0 ? 1 : i % 3];

/** The page takes the colours of that hour, and the browser's own edge with it. */
export function showHour(time: Time): void {
  document.documentElement.dataset.hour = time;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', HOURS[time].side);
}
