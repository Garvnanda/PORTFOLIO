/**
 * Chapter content. Typed data, zero logic.
 *
 * TODO(content): every string in this file is PLACEHOLDER. The owner writes the
 * real copy in Phase 8 — pad names, chapter titles, project descriptions,
 * dates, places. Nothing here is invented by the agent, and nothing here should
 * be treated as a draft to improve on.
 *
 * The structure is what Phase 2 is establishing. The words are not.
 */

export type Block =
  | { kind: 'text'; body: string }
  | { kind: 'project'; name: string; role: string; body: string; link?: string }
  /** An empty `src` draws the slot without an image. */
  | { kind: 'image'; src: string; alt: string }
  /** Shown out of the cockpit window rather than on the display. */
  | { kind: 'window'; src: string; alt: string };

export interface Chapter {
  /** Stable key. Safe to reference from code; the display strings are not. */
  id: string;
  /** TODO(content): real ICAO-style code, real or invented. */
  code: string;
  /** TODO(content): name of the landing site. */
  pad: string;
  /** TODO(content): chapter title. */
  title: string;
  blocks: Block[];
}

const placeholderBlocks = (): Block[] => [
  { kind: 'text', body: 'PLACEHOLDER' },
  { kind: 'project', name: 'PLACEHOLDER', role: 'PLACEHOLDER', body: 'PLACEHOLDER' },
  { kind: 'text', body: 'PLACEHOLDER' },
];

/**
 * Four chapters, one per pad. Order here is the default flight order;
 * whether the organisation ends up chronological or thematic is the owner's
 * call in Phase 8 and blocks nothing.
 */
export const CHAPTERS: Chapter[] = [
  { id: 'ch1', code: 'PLACEHOLDER', pad: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
  { id: 'ch2', code: 'PLACEHOLDER', pad: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
  { id: 'ch3', code: 'PLACEHOLDER', pad: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
  { id: 'ch4', code: 'PLACEHOLDER', pad: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
];
