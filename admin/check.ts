import { z } from 'zod';
import { BUILT, FIRST, type Colour } from '../src/built.ts';
import { idOf, STANDING, type Content, type Own } from '../src/content/portfolio.ts';
import { PILOT } from '../src/content/story.ts';
import { drawn } from '../src/letters.ts';
import { contrast, HOURS, type Hour } from '../src/palette.ts';
import { VIEW_ORDER } from '../src/scene/views.ts';

/**
 * What the panel may save. `SHAPE` is the form of the file, with the spaces round the words and
 * the empty lines gone; `check` is what is wrong with what is in it. The panel shows the second as
 * it is typed, and the server will not save what has a `stop` in it: the site would not start.
 */
const text = z.string().trim().max(5000);
const lines = z.array(text).max(100).transform((all) => all.filter(Boolean));
const hidden = z.boolean().optional().transform((is) => is || undefined);
const post = z.object({ what: text, where: text, when: text, body: lines, hidden });
const list = <T extends z.ZodType>(of: T) => z.array(of).max(100);
const links = list(z.object({ label: text, href: text })).transform((all) => all.filter((l) => l.label || l.href));


/** What the pilot was built to say, by where it is in `PILOT`: `leaving.2`. */
const flat = (of: unknown, path: string[] = []): [string, string][] =>
  typeof of === 'string' ? [[path.join('.'), of]] : typeof of === 'object' && of !== null ? Object.entries(of).flatMap(([key, v]) => flat(v, [...path, key])) : [];
export const LINES: Readonly<Record<string, string>> = Object.fromEntries(flat(PILOT));

/** What the pilot says, by when it is said. A test sees to it that none is missing. */
export const SCRIPT: readonly (readonly [when: string, lines: Readonly<Record<string, string>>])[] = [
  ['at the start', { 'hello.day': 'by day', 'hello.dusk': 'at dusk', 'hello.night': 'at night', again: 'been here before', ride: 'the pilot flies', guided: 'you fly, arrows', free: 'you fly, alone' }],
  ['on the way', { 'leaving.0': 'to About', 'leaving.1': 'to Education', 'leaving.2': 'to Projects', 'leaving.3': 'to Achievements', ahead: 'what is there', near: 'nearly there', mine: 'pilot takes over', yours: 'you take over' }],
  ['after landing', { 'landed.0': 'at About', 'landed.1': 'at Education', 'landed.2': 'at Projects', 'landed.3': 'at Achievements', roof: 'on some roof', 'marks.0.says': '90 and up', 'marks.1.says': '70 to 89', 'marks.2.says': 'under 70', score: 'the score', all: 'all four seen' }],
  ['controls tried', { 'found.1': 'the first', 'found.25': '25 of them', 'found.75': '75 of them', 'found.150': '150 of them', 'found.196': 'all of them' }],
  ['when it is quiet', { 'idle.0.says': 'CITY', 'idle.1.says': 'NVG', 'idle.2.says': 'FILM', 'idle.3.says': 'TIME', 'idle.4.says': 'EARS', 'idle.5.says': 'PACE', 'idle.6.says': 'SAY', 'idle.7.says': 'CABIN' }],
];

/** Only what is not as it was built goes into the file. So there is nothing in it once all is as it was. */
const changes = (built: Readonly<Record<string, string>>) => (now: Readonly<Record<string, string>> | undefined) => {
  const left = Object.entries(now ?? {}).filter(([key, value]) => key in built && value !== built[key]);
  return left.length ? Object.fromEntries(left) : undefined;
};

export const SHAPE = z.object({
  site: z.object({ title: text, description: text, share: text }),
  profile: z.object({ name: text, role: text, summary: text, about: lines, cv: text }),
  education: list(post),
  experience: list(post),
  projects: list(
    z.object({
      name: text, year: text, summary: text, role: text, body: lines, skills: lines, links, image: text, hidden,
    }),
  ),
  awards: list(z.object({ what: text, event: text, by: text, note: text, when: text, project: text, hidden })),
  skills: list(z.object({ name: text, skills: lines, hidden })),
  band: lines,
  contact: list(z.object({ label: text, value: text, href: text, hidden })),
  phone: text,
  own: list(z.object({ name: text, pad: z.number().int().min(0).max(3).nullable(), entries: list(post.extend({ image: text, links })), hidden })).optional().transform((all) => (all?.length ? all : undefined)),
  start: z.object({ hour: z.enum(Object.keys(HOURS)).optional(), view: z.enum(VIEW_ORDER).optional() }).optional().transform(changes(FIRST)),
  colours: z.record(z.string(), z.string().toLowerCase().regex(/^#[0-9a-f]{6}$/)).optional().transform(changes(BUILT)),
  pilot: z.record(z.string(), text).optional().transform(changes(LINES)),
}) satisfies z.ZodType<Content>;

/** The parts of the panel, in the order of the site. */
export const PARTS = ['about', 'education', 'experience', 'projects', 'awards', 'skills', 'contact', 'own', 'google', 'pilot', 'look'] as const;
export type Part = (typeof PARTS)[number];

export interface Problem {
  readonly part: Part;
  readonly text: string;
  /** It cannot be saved like this. */
  readonly stop?: boolean;
}

/** Keys for them in the cockpit: `PROJECT_KEYS` and the `SET` keys in `content/cockpit.ts`. */
export const PROJECT_KEYS = 12;
export const GROUP_KEYS = 4;

/** For the sections the owner adds: a name has to go on a lamp and a button, and every one takes a row of a board. */
const NAME_FITS = 24; // letters
export const CITY_FITS = 4;

/** Longer than this and it is still up when the next thing happens. */
const LINE_FITS = 140; // letters

/** What the colours are called in the panel. */
export const COLOUR_NAMES: Readonly<Record<Colour, string>> = {
  paper: 'light', ink: 'dark', slate: 'grey', sun: 'accent',
  daySide: 'background', dayMiddle: 'light behind', duskSide: 'background', duskMiddle: 'light behind', nightSide: 'background', nightMiddle: 'light behind',
};
/** What is written on what, and how far apart they have to be: 4.5 for text and 3 for large letters, as WCAG has it. */
const WRITTEN: readonly (readonly [text: Colour, on: Colour, least: number, when: Hour | ''])[] = [
  ['ink', 'paper', 4.5, ''], ['paper', 'slate', 4.5, ''], ['ink', 'sun', 4.5, ''],
  ...(Object.keys(HOURS) as Hour[]).flatMap((hour) => [['paper', `${hour}Side`, 4.5, hour], ['paper', `${hour}Middle`, 3, hour]] as const),
];

/** Six lines of it stand clear of the band of skills on a laptop. */
const SUMMARY_FITS = 220; // letters

/** `javascript:` is not a place to go to, and an address without https:// leads to a page of this site. */
const LINK = /^(https?:\/\/|mailto:|tel:|\/)\S+$/;
const shown = <T extends { readonly hidden?: boolean }>(all: readonly T[]): T[] => all.filter((v) => !v.hidden);

const repeated = (all: readonly string[]): string | undefined => all.find((v, i) => all.indexOf(v) !== i);

/** How much there is to read in it, without the addresses and what is hidden. */
function letters(of: unknown): number {
  if (typeof of === 'string') return of.length;
  if (typeof of !== 'object' || of === null || ('hidden' in of && of.hidden)) return 0;
  return Object.entries(of).reduce((sum, [key, value]) => sum + (key === 'href' || key === 'image' ? 0 : letters(value)), 0);
}

/** Which of the four places has the least to read: that is where the next section goes. */
export function quietest(c: Content, next?: Own): number {
  const read = [[c.profile.summary, c.profile.about, c.skills], [c.education, c.experience], c.projects, [c.awards, c.contact]].map(letters);
  for (const s of c.own ?? []) if (s !== next && s.pad !== null) read[s.pad] += letters(s);
  return read.indexOf(Math.min(...read));
}

/** Without these there would be a hole on the page, or words on it that are meant for the owner. By the names they have in the panel. */
const NEEDED = {
  education: { what: 'what' }, experience: { what: 'what' }, projects: { name: 'name' }, awards: { event: 'event', what: 'place' }, skills: { name: 'name' }, contact: { label: 'name', value: 'shown as' }, own: { name: 'name' },
} as const satisfies Partial<Record<Part, Readonly<Record<string, string>>>>;

export function check(c: Content): Problem[] {
  const own = c.own ?? [];
  const found: Problem[] = [];
  const stop = (part: Part, text: string) => found.push({ part, text, stop: true });
  const note = (part: Part, text: string) => found.push({ part, text });
  const link = (part: Part, of: string, href: string) => {
    if (href && !LINK.test(href)) stop(part, `The link of "${of}" has to start with https:// or mailto:`);
  };

  for (const [key, label] of [['name', 'name'], ['role', 'in a few words'], ['summary', 'short']] as const) if (!c.profile[key]) stop('about', `"${label}" is empty`);
  // It stands on the start screen in letters that are drawn one by one. Every other title can be typed instead.
  const missing = [...new Set(c.profile.name.toUpperCase())].filter((letter) => !drawn(letter));
  if (missing.length) stop('about', `Your name cannot have ${missing.join(' ')} in it: there is no 3D letter for that yet`);
  if (c.profile.summary.length > SUMMARY_FITS) note('about', `The short text has ${c.profile.summary.length} letters. Over ${SUMMARY_FITS} it runs into the helicopter on the start screen`);
  if (!c.site.title) stop('google', 'The title is empty');

  const filled = (part: Part, of: string, all: readonly { readonly hidden?: boolean }[], needed: Readonly<Record<string, string>>) =>
    all.forEach((v, i) => {
      for (const [key, label] of Object.entries(needed)) if (!v.hidden && !(v as Readonly<Record<string, unknown>>)[key]) stop(part, `${of}${i + 1}: "${label}" is empty. Fill it in, or hide this one`);
    });
  for (const [part, needed] of Object.entries(NEEDED) as [keyof typeof NEEDED, Readonly<Record<string, string>>][]) {
    const all: readonly { readonly hidden?: boolean }[] = c[part] ?? [];
    if (part !== 'own' && shown(all).length === 0) stop(part, 'The site needs at least one here that is not hidden');
    filled(part, 'Number ', all, needed);
  }

  for (const s of shown(own)) {
    const of = s.name || 'The new one';
    if (shown(s.entries).length === 0) stop('own', `${of}: there is nothing in it yet. Add an entry, or hide it`);
    if (s.name.length > NAME_FITS) stop('own', `${of}: the name has ${s.name.length} letters. ${NAME_FITS} is the most there is room for on a button`);
    filled('own', `${of}, number `, s.entries, { what: 'what' });
    for (const e of s.entries) for (const l of e.links) link('own', l.label || e.what, l.href);
  }
  const names = [...STANDING.map((s) => s.label as string), ...own.map((s) => s.name).filter(Boolean)].map(idOf);
  const twice = names.findIndex((id, i) => names.indexOf(id) !== i);
  if (twice >= 0) stop('own', `There is a section called "${own.filter((s) => s.name)[twice - STANDING.length].name}" already`);
  if (shown(own).filter((s) => s.pad !== null).length > CITY_FITS) stop('own', `The city has room for ${CITY_FITS} of them. Show the others on the page only`);

  // A project and a skill are found by their names.
  const project = repeated(c.projects.map((p) => p.name).filter(Boolean));
  if (project) stop('projects', `Two projects are called "${project}"`);
  const skill = repeated(c.skills.flatMap((g) => g.skills));
  if (skill) stop('skills', `"${skill}" is in there twice`);
  if (c.band.length === 0) stop('skills', 'The start screen needs at least one word');

  for (const p of c.projects) for (const l of p.links) link('projects', l.label || p.name, l.href);
  for (const l of c.contact) link('contact', l.label, l.href);
  if (c.profile.cv) link('contact', 'CV', c.profile.cv);

  const [projects, groups] = [shown(c.projects), shown(c.skills)];
  if (projects.length > PROJECT_KEYS) note('projects', `The cockpit has keys for the first ${PROJECT_KEYS} projects. The rest are on the page only`);
  if (groups.length > GROUP_KEYS) note('skills', `The cockpit has ${GROUP_KEYS} keys for groups. The rest are reached with a knob`);
  const known = new Set(groups.flatMap((g) => g.skills));
  for (const p of projects) for (const s of p.skills) if (!known.has(s)) note('projects', `${p.name}: "${s}" is not in Skills`);
  const all = [...known].join('\n').toLowerCase();
  for (const s of c.band) if (!all.includes(s.toLowerCase())) note('skills', `"${s}" goes by on the start screen, but is not in Skills`);
  for (const a of shown(c.awards)) if (a.project && !projects.some((p) => p.name === a.project)) note('awards', `${a.event}: the project "${a.project}" is not on the site, so the card does not name it`);

  const now = { ...BUILT, ...c.colours };
  for (const [ink, on, least, when] of WRITTEN) {
    const is = contrast(now[ink], now[on]);
    if (is < least) note('look', `${when && `${when}: `}"${COLOUR_NAMES[ink]}" on "${COLOUR_NAMES[on]}" is hard to read. They are ${is.toFixed(1)} to 1 apart, and it takes ${least}`);
  }
  for (const [at, line] of Object.entries(c.pilot ?? {})) {
    const of = `"${line.length > 30 ? `${line.slice(0, 28)}..` : line}"`;
    if (line.length > LINE_FITS) note('pilot', `${of} has ${line.length} letters. Over ${LINE_FITS} is a lot to read while flying`);
    const known = at.startsWith('found.') ? '{left}' : LINES[at];
    for (const word of line.match(/\{\w+\}/g) ?? []) if (!known.includes(word)) note('pilot', `${of}: nothing is filled in for ${word} here, so visitors see it like that`);
  }
  return found;
}

/** Both at once, for whatever was typed or sent. Without `content` it is not even the right form. */
export function inspect(typed: unknown): { readonly content: Content | null; readonly problems: readonly Problem[] } {
  const { data, error } = SHAPE.safeParse(typed);
  if (data) return { content: data, problems: check(data) };
  const [where] = error.issues[0].path;
  const part = PARTS.find((p) => p === where) ?? (where === 'site' ? 'google' : where === 'band' ? 'skills' : where === 'phone' ? 'contact' : where === 'start' || where === 'colours' ? 'look' : 'about');
  return { content: null, problems: [{ part, text: 'Something here is too long', stop: true }] };
}
