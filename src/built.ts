import type { Content } from './content/portfolio.ts';

/**
 * What the site was built with, where the owner can have it another way: this is what the panel goes
 * back to. The pilot's lines are in `content/story.ts`. Nothing here loads the content file, because
 * `vite.config.ts` loads this, and Vite starts again when a file its configuration came from changes.
 */
/** The hour it is and the view that is picked for whoever has not been here before. */
export const FIRST = { hour: 'night', view: 'first' } as const;
/** What each is for is in `palette.ts`. */
export const BUILT = {
  paper: '#f4f1ea', ink: '#14120f', slate: '#282b31', sun: '#ffc81e',
  daySide: '#36444e', dayMiddle: '#73889a',
  duskSide: '#33282a', duskMiddle: '#8d6558',
  nightSide: '#121417', nightMiddle: '#41464e',
} as const;
export type Colour = keyof typeof BUILT;

const ENTITIES: Readonly<Record<string, string>> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };

/**
 * `index.html` with what is the owner's put in: the title and the description, which is all that
 * whoever does not run scripts will see, and the hour and the colours, which have to be right before
 * there is any script. Done by `vite.config.ts`.
 */
export function dressed(html: string, { site, start, colours }: Pick<Content, 'site' | 'start' | 'colours'>): string {
  const { hour } = { ...FIRST, ...start };
  const known: Readonly<Record<string, string>> = { ...BUILT, ...colours, ...site, hour };
  return html.replace(/%(\w+)%/g, (whole, key: string) => known[key]?.replace(/[&<>"]/g, (c) => ENTITIES[c]) ?? whole);
}
