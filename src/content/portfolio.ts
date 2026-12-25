/**
 * Everything the site says about its owner, and the only file to edit to change it.
 * The boards on the four terminals, the cockpit's screens and keys, the page on the
 * main display, the search in the computer and the plain page at /portfolio are all drawn
 * from these lists.
 *
 * TODO(content): every PLACEHOLDER below is the owner's to write. Nothing here is
 * invented by the agent, and nothing here is a draft to improve on. Lists can be any
 * length; a board has six rows of 26 letters, and there is a key for the first twelve projects.
 * Leave a link's `href` empty until it is real: it is then shown as plain text.
 */
export interface Link {
  readonly label: string;
  readonly href: string;
}

export interface Project {
  readonly name: string;
  readonly year: string;
  /** One line. What it is, for somebody who will read nothing else. */
  readonly summary: string;
  /** What the owner did on it. */
  readonly role: string;
  /** Paragraphs: the problem, what was built, what came of it. */
  readonly body: readonly string[];
  /** Spelled as they are in SKILLS, which is how a skill finds its projects. */
  readonly skills: readonly string[];
  readonly links: readonly Link[];
  /** File in `public/`, or empty for none. */
  readonly image: string;
}

export interface SkillGroup {
  readonly name: string;
  readonly skills: readonly string[];
}

/** A job, a degree, anything with a beginning and an end. */
export interface Post {
  readonly what: string;
  readonly where: string;
  readonly when: string;
  readonly body: readonly string[];
}

export interface Contact {
  readonly label: string;
  readonly value: string;
  readonly href: string;
}

export const PROFILE = {
  name: 'PLACEHOLDER',
  role: 'PLACEHOLDER',
  /** One or two sentences, shown first everywhere. */
  summary: 'PLACEHOLDER',
  /** Paragraphs under it on the ABOUT page. */
  about: ['PLACEHOLDER'],
  /** Path or address of a CV. Empty until there is one. */
  cv: '',
};

const project = (): Project => ({
  name: 'PLACEHOLDER', year: 'PLACEHOLDER', summary: 'PLACEHOLDER', role: 'PLACEHOLDER', body: ['PLACEHOLDER'], skills: ['PLACEHOLDER'], links: [], image: '',
});
export const PROJECTS: readonly Project[] = [project(), project(), project(), project()];

export const SKILLS: readonly SkillGroup[] = [
  { name: 'PLACEHOLDER', skills: ['PLACEHOLDER', 'PLACEHOLDER', 'PLACEHOLDER'] },
  { name: 'PLACEHOLDER', skills: ['PLACEHOLDER', 'PLACEHOLDER', 'PLACEHOLDER'] },
  { name: 'PLACEHOLDER', skills: ['PLACEHOLDER', 'PLACEHOLDER', 'PLACEHOLDER'] },
];

const post = (): Post => ({ what: 'PLACEHOLDER', where: 'PLACEHOLDER', when: 'PLACEHOLDER', body: ['PLACEHOLDER'] });
export const EXPERIENCE: readonly Post[] = [post(), post()];
export const EDUCATION: readonly Post[] = [post()];

export const CONTACT: readonly Contact[] = [
  { label: 'EMAIL', value: 'PLACEHOLDER', href: '' },
  { label: 'GITHUB', value: 'PLACEHOLDER', href: '' },
  { label: 'LINKEDIN', value: 'PLACEHOLDER', href: '' },
];

/**
 * TODO(content): the place whose sky the LIVE setting shows, to one decimal: near enough for
 * the weather and no nearer. While it is null, LIVE asks visitors where they are and shows
 * them their own.
 */
export const SKY_AT: { readonly latitude: number; readonly longitude: number } | null = null;

/**
 * What there is to read, in the order it is read, and which of the four places in the city
 * it is kept at: see `PADS` in `sim/pad.ts`. The first of the sections at a place is what
 * the place is called.
 */
export const SECTIONS = [
  { id: 'about', label: 'ABOUT', pad: 0 },
  { id: 'skills', label: 'SKILLS', pad: 0 },
  { id: 'projects', label: 'PROJECTS', pad: 1 },
  { id: 'experience', label: 'EXPERIENCE', pad: 2 },
  { id: 'education', label: 'EDUCATION', pad: 2 },
  { id: 'contact', label: 'CONTACT', pad: 3 },
] as const;
export type SectionId = (typeof SECTIONS)[number]['id'];
