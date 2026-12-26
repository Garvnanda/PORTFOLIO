import { CONTROLS } from '../content/cockpit';
import { PILOT } from '../content/story';
import { HOLDS } from './library';

/** What the pilot says, with the numbers and names of this particular portfolio put in. */

/** How many things there are in the cockpit to be worked. */
export const HOW_MANY = Object.keys(CONTROLS).length;

/** Puts what is known in place of the `{words}` of a line. */
export const fill = (line: string, known: Readonly<Record<string, string | number>>): string =>
  line.replace(/\{(\w+)\}/g, (whole, word: string) => String(known[word] ?? whole));

export const ahead = (pad: number): string => fill(PILOT.ahead, { holds: HOLDS[pad] });

/** Where this is, and what there is to see, for whoever asks. */
export const aboutHere = (pad: number, onPad: boolean): string => (onPad ? `${PILOT.landed[pad]} ${ahead(pad)}` : `${PILOT.leaving[pad]} ${ahead(pad)}`);

/** What a landing somebody has flown themselves was like. */
export const verdict = (score: number): string => `${PILOT.marks.find((m) => score >= m.from)!.says} ${fill(PILOT.score, { score })}`;

/** ms, as long as it takes to read twice. */
export const forReading = (text: string): number => 1800 + text.length * 62;
