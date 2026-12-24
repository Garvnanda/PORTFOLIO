/**
 * ATC lines heard during an approach, one set per pad.
 *
 * TODO(content): the owner writes these in Phase 8. Dry, professional, real radio
 * phraseology — never jokes. A line that still says PLACEHOLDER is shown in dev and
 * kept off the air in production.
 *
 * To give a line a voice: run `scripts/build-voice.py` on it, then set `audio` to
 * the name it was written under. A line without audio is still shown as a subtitle.
 *
 * The landing verdicts in `sim/grading.ts` are the exception: those are generic
 * phraseology specified in TECHNICAL.md, not content about the owner.
 */
export interface RadioLine {
  text: string;
  /** File name in `public/audio/voice/`, without the extension. */
  audio?: string;
}

export interface PadRadio {
  /** On departure, or at the first briefing. */
  briefing: RadioLine;
  /** As the approach starts. */
  cleared: RadioLine;
  /** Inside the last few hundred metres. */
  shortFinal: RadioLine;
}

const placeholder = (): PadRadio => ({
  briefing: { text: 'PLACEHOLDER' },
  cleared: { text: 'PLACEHOLDER' },
  shortFinal: { text: 'PLACEHOLDER' },
});

export const RADIO: readonly PadRadio[] = [placeholder(), placeholder(), placeholder(), placeholder()];
