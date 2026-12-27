import { FIRST } from '../built.ts';
import data from './portfolio.json' with { type: 'json' };

/**
 * Everything the site says about its owner. The words are in `portfolio.json`, which the panel
 * writes (`npm run admin`, see `admin/`) and which can be edited by hand as well; here is what is
 * in it, and where in the city it is kept. The boards on the four terminals, the cockpit's
 * screens and keys, the pages beside the city, the search in the computer and the plain page at
 * /portfolio are all drawn from these lists.
 *
 * Every fact is from the owner, or from the owner's resume (`public/resume.pdf`). Nothing here is
 * to be made up: a field that is not known stays empty and is left out, and 'PLACEHOLDER' gets a
 * stand-in. Lists can be any length but empty; a board has six rows of 26 letters, and there is a
 * key for the first twelve projects.
 * What a project measured is part of its text, and not a figure beside it: the owner wants the
 * projects read as projects, and what is put in front is what they won.
 */
interface Item {
  /** Kept in the file and nowhere else: `vite.config.ts` takes it out, so no page or download has it. */
  readonly hidden?: boolean;
}

export interface Link {
  readonly label: string;
  /** Empty until it is real: it is then shown as plain text. */
  readonly href: string;
}

export interface Project extends Item {
  readonly name: string;
  readonly year: string;
  /** One line. What it is, for somebody who will read nothing else. */
  readonly summary: string;
  /** What the owner did on it, if it was not all of it. */
  readonly role: string;
  /** Paragraphs: the problem, what was built, what came of it. */
  readonly body: readonly string[];
  /** Spelled as they are in `skills`, which is how a skill finds its projects. */
  readonly skills: readonly string[];
  readonly links: readonly Link[];
  /** File in `public/`, or empty for none. */
  readonly image: string;
}

export interface Award extends Item {
  /** `WON`, or another place. */
  readonly what: string;
  /** Its own name, which is what a board has room for the beginning of. */
  readonly event: string;
  readonly by: string;
  readonly note: string;
  readonly when: string;
  /** Spelled as it is in `projects`, which is how the two find each other. Empty for none. */
  readonly project: string;
}

/** There are keys for four of them. A screen shows the first five skills of each. */
export interface SkillGroup extends Item {
  readonly name: string;
  readonly skills: readonly string[];
}

/** A job, a degree, anything with a beginning and an end. */
export interface Post extends Item {
  readonly what: string;
  readonly where: string;
  readonly when: string;
  readonly body: readonly string[];
}

/** The same with something to look at and somewhere to go. Here nothing but `what` has to be there. */
export interface OwnPost extends Post {
  /** File in `public/`, or empty for none. */
  readonly image: string;
  readonly links: readonly Link[];
}

/** A section the owner has added. It is laid out like the studies, whatever is in it. */
export interface Own extends Item {
  readonly name: string;
  /** Which of the four places it is kept at. `null`: it is on the plain page and not in the city. */
  readonly pad: number | null;
  readonly entries: readonly OwnPost[];
}

export interface Contact extends Item {
  readonly label: string;
  readonly value: string;
  readonly href: string;
}

export interface Content {
  /** What a search engine and a shared link show. `vite.config.ts` puts it into `index.html`. */
  readonly site: { readonly title: string; readonly description: string; readonly share: string };
  readonly profile: {
    readonly name: string;
    readonly role: string;
    /** One or two sentences, shown first everywhere. */
    readonly summary: string;
    /** Paragraphs under it on the ABOUT page. */
    readonly about: readonly string[];
    /** Path or address of a CV. Empty until there is one. */
    readonly cv: string;
  };
  readonly education: readonly Post[];
  readonly experience: readonly Post[];
  readonly projects: readonly Project[];
  readonly awards: readonly Award[];
  readonly skills: readonly SkillGroup[];
  /** What goes by on the start screen: names of much the same length, as they are said and not as `skills` spells them. */
  readonly band: readonly string[];
  readonly contact: readonly Contact[];
  /**
   * Folded away under the other ways to get in touch, and on no board, screen or search: the owner
   * wants it there for whoever looks for it, and not on show. Empty, there is no such line.
   */
  readonly phone: string;
  /** After all the others, in this order. The file does not have it for as long as there are none. */
  readonly own?: readonly Own[];

  // What the owner has changed of how the site was built: see `built.ts`. What is not in the file is as it was.
  /** See `FIRST`. */
  readonly start?: { readonly hour?: string; readonly view?: string };
  /** By the names they have in `BUILT`. */
  readonly colours?: Readonly<Record<string, string>>;
  /** By where they are in `PILOT` in `story.ts`, like `leaving.2`. Empty, the pilot says nothing there. */
  readonly pilot?: Readonly<Record<string, string>>;
}

const content: Content = data;
export const PROFILE = content.profile;
export const EDUCATION = content.education;
export const EXPERIENCE = content.experience;
export const PROJECTS = content.projects;
export const AWARDS = content.awards;
export const SKILLS = content.skills;
export const SHOWN_SKILLS = content.band;
export const CONTACT = content.contact;
export const PHONE = content.phone;

export const START = { ...FIRST, ...content.start };
export const { colours: COLOURS = {}, pilot: LINES = {} } = content;

/** What a first place is called. On a board it is the row in yellow. */
export const WON = 'Winner';

/**
 * The place whose sky the LIVE setting shows, to one decimal: near enough for the weather and
 * no nearer. If it is null, LIVE asks visitors where they are and shows them their own.
 */
export const SKY_AT: { readonly name: string; readonly latitude: number; readonly longitude: number } | null = { name: 'New Delhi', latitude: 28.6, longitude: 77.2 };

/**
 * What there always is to read, in the order it is read, and which of the four places in the city
 * it is kept at: see `PADS` in `sim/pad.ts`. The first of the sections at a place is what
 * the place is called.
 */
export const STANDING = [
  { id: 'about', label: 'ABOUT', pad: 0 },
  { id: 'education', label: 'EDUCATION', pad: 1 },
  { id: 'experience', label: 'EXPERIENCE', pad: 1 },
  { id: 'projects', label: 'PROJECTS', pad: 2 },
  { id: 'awards', label: 'ACHIEVEMENTS', pad: 3 },
  { id: 'skills', label: 'SKILLS', pad: 0 },
  { id: 'contact', label: 'CONTACT', pad: 3 },
] as const;

/** Its address on the plain page. The start keeps it apart from the ones above. */
export const idOf = (name: string): `my-${string}` => `my-${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}`;
export const OWN = (content.own ?? []).map((s) => ({ ...s, id: idOf(s.name) }));

export type SectionId = (typeof STANDING)[number]['id'] | (typeof OWN)[number]['id'];
/** Everything there is in the city. What the owner has added comes last: what has been read is remembered by number. */
export const SECTIONS: readonly { readonly id: SectionId; readonly label: string; readonly pad: number }[] = [
  ...STANDING,
  ...OWN.flatMap(({ id, name, pad }) => (pad === null ? [] : [{ id, label: name.toUpperCase(), pad }])),
];

/** The pages there are, in the order they are read: the first at each of the four places, and how to get in touch. */
export const PAGES = ['about', 'education', 'projects', 'awards', 'contact'] as const satisfies readonly SectionId[];

/** What each of the four places is called wherever there is room for it. A small screen says the first section kept there. */
export const PLACES = ['About', 'Education + Experience', 'Projects', 'Achievements'] as const;
