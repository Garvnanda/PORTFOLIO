import { CONTROLS } from '../content/cockpit';
import { LINES } from '../content/portfolio';
import { PILOT as BUILT } from '../content/story';
import { HOLDS } from './library';

/** What the pilot says, with the numbers and names of this particular portfolio put in. */

/** Each line as the owner has it, if it is not the one it was built with. The numbers and the order stay. */
function mine<T>(of: T, path: string[] = []): T {
  if (typeof of === 'string') return (LINES[path.join('.')] ?? of) as T;
  if (typeof of !== 'object' || of === null) return of;
  const all = Object.entries(of).map(([key, v]) => [key, mine(v, [...path, key])] as const);
  return (Array.isArray(of) ? all.map(([, v]) => v) : Object.fromEntries(all)) as T;
}
export const PILOT = mine(BUILT);

/** How many things there are in the cockpit to be worked. */
export const HOW_MANY = Object.keys(CONTROLS).length;

/** Puts what is known in place of the `{words}` of a line. */
export const fill = (line: string, known: Readonly<Record<string, string | number>>): string =>
  line.replace(/\{(\w+)\}/g, (whole, word: string) => String(known[word] ?? whole));

export const ahead = (pad: number): string => fill(PILOT.ahead, { holds: HOLDS[pad] });

/** Where this is, and what there is to see, for whoever asks. */
export const aboutHere = (pad: number, onPad: boolean): string => `${(onPad ? PILOT.landed : PILOT.leaving)[pad]} ${ahead(pad)}`.trim();

/** What a landing somebody has flown themselves was like. */
export const verdict = (score: number): string => `${PILOT.marks.find((m) => score >= m.from)!.says} ${fill(PILOT.score, { score })}`.trim();

/** ms, as long as it takes to read twice. */
export const forReading = (text: string): number => 1800 + text.length * 62;
