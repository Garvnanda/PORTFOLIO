/**
 * Chapter content. Typed data, zero logic.
 *
 * TODO(content): every string in this file is PLACEHOLDER. The owner writes the
 * real copy in Phase 8 — airport names, chapter titles, project descriptions,
 * dates, places. Nothing here is invented by the agent, and nothing here should
 * be treated as a draft to improve on.
 *
 * The structure is what Phase 2 is establishing. The words are not.
 */

export type Block =
  | { kind: 'text'; body: string }
  | { kind: 'project'; name: string; role: string; body: string; link?: string }
  | { kind: 'image'; src: string; alt: string }
  /** Shown out of the cockpit window rather than on the display. */
  | { kind: 'window'; src: string; alt: string };

export interface Chapter {
  /** Stable key. Safe to reference from code; the display strings are not. */
  id: string;
  /** TODO(content): real ICAO-style code, real or invented. */
  code: string;
  /** TODO(content): airport name. */
  airport: string;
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
 * Four chapters, one per airport. Order here is the default flight order;
 * whether the organisation ends up chronological or thematic is the owner's
 * call in Phase 8 and blocks nothing.
 */
export const CHAPTERS: Chapter[] = [
  { id: 'ch1', code: 'PLACEHOLDER', airport: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
  { id: 'ch2', code: 'PLACEHOLDER', airport: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
  { id: 'ch3', code: 'PLACEHOLDER', airport: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
  { id: 'ch4', code: 'PLACEHOLDER', airport: 'PLACEHOLDER', title: 'PLACEHOLDER', blocks: placeholderBlocks() },
];

/**
 * ATC lines heard during an approach.
 * TODO(content): the owner writes these per airport in Phase 8. Dry,
 * professional, real radio phraseology — never jokes.
 *
 * The landing verdicts in `sim/grading.ts` are the exception: those are generic
 * phraseology specified in TECHNICAL.md, not content about the owner.
 */
export const RADIO_LINES: Record<string, string> = {
  briefing: 'PLACEHOLDER',
  cleared: 'PLACEHOLDER',
  shortFinal: 'PLACEHOLDER',
};
