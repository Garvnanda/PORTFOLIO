import {
  AWARDS, CONTACT, EDUCATION, EXPERIENCE, PAGES, PROFILE, PROJECTS, SECTIONS, SKILLS, WON, type Post, type SectionId,
} from '../content/portfolio';

/**
 * The portfolio as the cockpit needs it: every section as a list of entries with a short
 * name each, and a search over all of them. Worked out once; the content never changes.
 */
export interface Entry {
  readonly section: SectionId;
  readonly item: number;
  /** Short enough for a screen the size of a hand. */
  readonly name: string;
  readonly note: string;
}

/** What the owner wrote, or a plain stand-in for as long as nothing has been written. */
export const written = (value: string, otherwise = ''): string => (value === '' || value === 'PLACEHOLDER' ? otherwise : value);

const posts = (section: SectionId, list: readonly Post[], kind: string): Entry[] =>
  list.map((p, item) => ({ section, item, name: written(p.what, `${kind} ${item + 1}`), note: [written(p.where), written(p.when)].filter(Boolean).join(', ') }));

export const ENTRIES: Readonly<Record<SectionId, readonly Entry[]>> = {
  about: [{ section: 'about', item: 0, name: written(PROFILE.name, 'YOUR NAME'), note: written(PROFILE.role, 'YOUR ROLE') }],
  projects: PROJECTS.map((p, item) => ({ section: 'projects', item, name: written(p.name, `PROJECT ${item + 1}`), note: written(p.summary) })),
  skills: SKILLS.map((g, item) => ({ section: 'skills', item, name: written(g.name, `SKILL GROUP ${item + 1}`), note: g.skills.map((s) => written(s)).filter(Boolean).join(', ') })),
  awards: AWARDS.map((a, item) => ({ section: 'awards', item, name: a.event, note: [a.what, a.by, a.when].join(', ') })),
  experience: posts('experience', EXPERIENCE, 'JOB'),
  education: posts('education', EDUCATION, 'STUDY'),
  contact: CONTACT.map((c, item) => ({ section: 'contact', item, name: c.label, note: written(c.value) })),
};

/** Jobs and studies in one list, for the screen that shows both. */
export const CAREER: readonly Entry[] = [...ENTRIES.experience, ...ENTRIES.education];

/** Every skill once, in the order of the groups. */
export const SKILL_LIST: readonly string[] = SKILLS.flatMap((g) => g.skills);
export const skillName = (n: number): string => written(SKILL_LIST[n] ?? '', `SKILL ${n + 1}`);

/** An award in two words or so, for a row of a board: as many whole words of the event as there is room for. */
export function awardRow(item: number, room: number): readonly [event: string, what: string] {
  const { what, event } = AWARDS[item];
  const place = what.replace(/^1st (?=Runner)/i, '');
  const words = event.replace(/^The /, '').split(' ');
  while (words.length > 1 && words.join(' ').length + 1 + place.length > room) words.pop();
  return [words.join(' '), place];
}

export const labelOf = (id: SectionId): string => SECTIONS.find((s) => s.id === id)!.label;
/** What a place opens with, and is called where there is little room: the first of the sections kept there. */
export const sectionAt = (pad: number): (typeof SECTIONS)[number] => SECTIONS.find((s) => s.pad === pad)!;
export const padOf = (id: SectionId): number => SECTIONS.find((s) => s.id === id)!.pad;
/** The page a section is on. */
export const pageOf = (id: SectionId): (typeof PAGES)[number] => PAGES.find((p) => p === id) ?? (sectionAt(padOf(id)).id as (typeof PAGES)[number]);

const count = (n: number, one: string, many = `${one}s`): string => (n ? `${n} ${n === 1 ? one : many}` : '');
/** What there is at each of the four, short enough to go under its name. */
export const HOLDS: readonly string[] = [
  ['profile', count(SKILL_LIST.length, 'skill')],
  [count(EDUCATION.length, 'study', 'studies'), count(EXPERIENCE.length, 'job')],
  [count(PROJECTS.length, 'project')],
  [count(AWARDS.filter((a) => a.what === WON).length, 'hackathon win'), count(AWARDS.filter((a) => a.what !== WON).length, 'runner-up place'), 'how to get in touch'],
].map((parts) => parts.filter(Boolean).join(', '));

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** The projects a skill was used in. */
export const usedIn = (skill: string): readonly Entry[] =>
  skill ? ENTRIES.projects.filter((e) => PROJECTS[e.item].skills.some((s) => same(s, skill))) : [];

/** Everything written about one entry, in one lower-case string to look in. */
const TEXT = new Map<Entry, string>(
  Object.values(ENTRIES).flat().map((e) => {
    const { section, item } = e;
    const source: unknown =
      section === 'about' ? PROFILE : section === 'awards' ? AWARDS[item] : section === 'projects' ? { ...PROJECTS[item], won: AWARDS.filter((a) => a.project === PROJECTS[item].name) } : section === 'skills' ? SKILLS[item]
      : section === 'experience' ? EXPERIENCE[item] : section === 'education' ? EDUCATION[item] : CONTACT[item];
    const words = JSON.stringify(Object.values(source as object));
    return [e, `${labelOf(section)} ${e.name} ${words}`.toLowerCase()];
  }),
);

/** Entries holding every word typed, those that have it in their name first. */
export function find(typed: string, most = 10): readonly Entry[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const named = (e: Entry) => Number(words.every((w) => e.name.toLowerCase().includes(w)));
  return [...TEXT].filter(([, text]) => words.every((w) => text.includes(w))).map(([e]) => e).sort((a, b) => named(b) - named(a)).slice(0, most);
}
