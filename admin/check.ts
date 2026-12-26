import { z } from 'zod';
import type { Content } from '../src/content/portfolio.ts';
import { drawn } from '../src/letters.ts';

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

export const SHAPE = z.object({
  site: z.object({ title: text, description: text, share: text }),
  profile: z.object({ name: text, role: text, summary: text, about: lines, cv: text }),
  education: list(post),
  experience: list(post),
  projects: list(
    z.object({
      name: text, year: text, summary: text, role: text, body: lines, skills: lines,
      links: list(z.object({ label: text, href: text })).transform((all) => all.filter((l) => l.label || l.href)),
      image: text, hidden,
    }),
  ),
  awards: list(z.object({ what: text, event: text, by: text, note: text, when: text, project: text, hidden })),
  skills: list(z.object({ name: text, skills: lines, hidden })),
  band: lines,
  contact: list(z.object({ label: text, value: text, href: text, hidden })),
  phone: text,
}) satisfies z.ZodType<Content>;

/** The parts of the panel, in the order of the site. */
export const PARTS = ['about', 'education', 'experience', 'projects', 'awards', 'skills', 'contact', 'google'] as const;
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

/** Six lines of it stand clear of the band of skills on a laptop. */
const SUMMARY_FITS = 220; // letters

/** `javascript:` is not a place to go to, and an address without https:// leads to a page of this site. */
const LINK = /^(https?:\/\/|mailto:|tel:|\/)\S+$/;
const shown = <T extends { readonly hidden?: boolean }>(all: readonly T[]): T[] => all.filter((v) => !v.hidden);

const repeated = (all: readonly string[]): string | undefined => all.find((v, i) => all.indexOf(v) !== i);

export function check(c: Content): Problem[] {
  const found: Problem[] = [];
  const stop = (part: Part, text: string) => found.push({ part, text, stop: true });
  const note = (part: Part, text: string) => found.push({ part, text });
  const link = (part: Part, of: string, href: string) => {
    if (href && !LINK.test(href)) stop(part, `The link of "${of}" has to start with https:// or mailto:`);
  };

  if (!c.profile.name) stop('about', 'Your name is empty');
  // It stands on the start screen in letters that are drawn one by one. Every other title can be typed instead.
  const missing = [...new Set(c.profile.name.toUpperCase())].filter((letter) => !drawn(letter));
  if (missing.length) stop('about', `Your name cannot have ${missing.join(' ')} in it: there is no 3D letter for that yet`);
  if (c.profile.summary.length > SUMMARY_FITS) note('about', `The short text has ${c.profile.summary.length} letters. Over ${SUMMARY_FITS} it runs into the helicopter on the start screen`);
  if (!c.site.title) stop('google', 'The title is empty');

  const lists = [
    ['education', c.education, (i: number) => c.education[i].what],
    ['experience', c.experience, (i: number) => c.experience[i].what],
    ['projects', c.projects, (i: number) => c.projects[i].name],
    ['awards', c.awards, (i: number) => c.awards[i].event && c.awards[i].what],
    ['skills', c.skills, (i: number) => c.skills[i].name],
    ['contact', c.contact, (i: number) => c.contact[i].label],
  ] as const;
  for (const [part, all, name] of lists) {
    if (shown<{ hidden?: boolean }>(all).length === 0) stop(part, 'The site needs at least one here that is not hidden');
    all.forEach((v, i) => !v.hidden && !name(i) && stop(part, `Number ${i + 1} has no name yet. Give it one, or hide it`));
  }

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
  return found;
}

/** Both at once, for whatever was typed or sent. Without `content` it is not even the right form. */
export function inspect(typed: unknown): { readonly content: Content | null; readonly problems: readonly Problem[] } {
  const { data, error } = SHAPE.safeParse(typed);
  if (data) return { content: data, problems: check(data) };
  const [where] = error.issues[0].path;
  const part = PARTS.find((p) => p === where) ?? (where === 'site' ? 'google' : where === 'band' ? 'skills' : where === 'phone' ? 'contact' : 'about');
  return { content: null, problems: [{ part, text: 'Something here is too long', stop: true }] };
}
