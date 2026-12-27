import type { Award, Own, SectionId } from '../content/portfolio';

/** How words are put on the rows of a split-flap board. The panel in `admin/` shows the same rows, so nothing here is drawn or loaded. */
export const COLUMNS = 26;
export const ROWS = 6;

export interface Row {
  readonly text: string;
  /** From this column on, and up to that one, paler: what goes with the rest of the row. */
  readonly less: readonly [number, number];
  readonly open: { readonly section: SectionId; readonly item: number } | null;
  /** In yellow: there is one such row in the city. */
  readonly gold?: boolean;
}
export type Open = Row['open'];

export const cut = (value: string, room: number): string => (value.length <= room ? value : `${value.slice(0, Math.max(room - 2, 0)).trimEnd()}..`);
/** One thing at each end of the row. The right end stays whole, but of dates that leave no room for the left one, only the last year. */
export function ends(left: string, right: string, open: Open, lessLeft = 0): Row {
  const tight = left.length + 1 + right.length > COLUMNS;
  const end = cut(((tight && right.match(/\d{4}/g)?.at(-1)) || right).toUpperCase(), COLUMNS - 8);
  const start = cut(left.toUpperCase(), COLUMNS - (end ? end.length + 1 : 0));
  return { text: start.padEnd(COLUMNS - end.length) + end, less: lessLeft ? [0, lessLeft] : [COLUMNS - end.length, COLUMNS], open };
}

/** Broken between words into at most so many rows. Of what is too long, as many clauses as fit: a board does not stop in the middle of a word. */
export function wrap(value: string, most: number): string[] {
  const lines: string[] = [];
  for (const word of value.toUpperCase().split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= COLUMNS) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(cut(word, COLUMNS));
  }
  const shorter = lines.length > most && value.match(/^(.+)(?:[,;:.] | and ).+$/is)?.[1];
  if (shorter) return wrap(shorter, most);
  if (lines.length > most) lines[most - 1] = cut(`${lines[most - 1]} ${lines[most]}`, COLUMNS);
  return lines.slice(0, most);
}

/** What the owner has added has one row, at the foot of the board it is on: its name, and how much is in it. */
export const ownRow = ({ name, entries }: Pick<Own, 'name' | 'entries'>, open: Open): Row => ends(name, `${entries.length}`, open);

/** An award in two words or so, for a row of a board: as many whole words of the event as there is room for. */
export function awardRow({ what, event }: Pick<Award, 'what' | 'event'>): readonly [event: string, what: string] {
  const place = what.replace(/^1st (?=Runner)/i, '');
  const words = event.replace(/^The /, '').split(' ');
  while (words.length > 1 && words.join(' ').length + 1 + place.length > COLUMNS) words.pop();
  return [words.join(' '), place];
}
