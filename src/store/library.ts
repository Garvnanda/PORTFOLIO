import {
  AWARDS, CONTACT, EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SECTIONS, SKILLS, type Post, type SectionId,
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
  experience: posts('experience', EXPERIENCE, 'JOB'),
  education: posts('education', EDUCATION, 'STUDY'),
  contact: CONTACT.map((c, item) => ({ section: 'contact', item, name: c.label, note: written(c.value) })),
};

/** Jobs and studies in one list, for the screen that shows both. */
export const CAREER: readonly Entry[] = [...ENTRIES.experience, ...ENTRIES.education];

/** Every skill once, in the order of the groups. */
export const SKILL_LIST: readonly string[] = SKILLS.flatMap((g) => g.skills);
export const skillName = (n: number): string => written(SKILL_LIST[n] ?? '', `SKILL ${n + 1}`);

export const labelOf = (id: SectionId): string => SECTIONS.find((s) => s.id === id)!.label;
/** What a place is called: the first of the sections kept there. */
export const sectionAt = (pad: number): (typeof SECTIONS)[number] => SECTIONS.find((s) => s.pad === pad)!;

/** Everything kept at each of the four, a line for each. What the rings on the way there put up. */
export const KEPT_AT: readonly (readonly Entry[])[] = [0, 1, 2, 3].map((pad) => SECTIONS.filter((s) => s.pad === pad).flatMap((s) => ENTRIES[s.id]));

const count = (n: number, one: string, many = `${one}s`): string => (n ? `${n} ${n === 1 ? one : many}` : '');
/** What there is at each of the four, short enough to go under its name. */
export const HOLDS: readonly string[] = [
  ['profile', count(SKILL_LIST.length, 'skill')],
  [count(PROJECTS.length, 'project')],
  [count(EXPERIENCE.length, 'job'), count(EDUCATION.length, 'study', 'studies')],
  CONTACT.map((c) => c.label.toLowerCase()),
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
      section === 'about' ? { ...PROFILE, AWARDS } : section === 'projects' ? { ...PROJECTS[item], won: AWARDS.filter((a) => a.project === PROJECTS[item].name) } : section === 'skills' ? SKILLS[item]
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
