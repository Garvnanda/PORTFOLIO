import { expect, it } from 'vitest';
import { probeFrame, resetProbe, type Probe } from './quality';

const p: Probe = { frames: 0, late: 0, elapsed: 0 };

/** Repeats a pattern of frame times (ms) until the probe gives a verdict. */
function verdict(pattern: number[]): boolean | null {
  resetProbe(p);
  for (let i = 0; i < 1000; i++) {
    const v = probeFrame(p, pattern[i % pattern.length] / 1000);
    if (v !== null) return v;
  }
  return null;
}

it.each([
  ['60Hz on time', [16.7], true],
  ['60Hz with timestamp noise', [16.2, 17.2], true],
  ['144Hz, every second refresh', [13.9], true],
  ['one dropped frame in twenty', [...Array<number>(19).fill(16.7), 33.4], true],
  ['144Hz alternating two and three refreshes', [13.9, 20.8], false],
  ['steady 45fps on a 90Hz display', [22.2], false],
  ['30fps', [33.3], false],
  ['nothing but tab switches', [900], null],
  ['a stopped clock', [0], null],
])('%s', (_name, pattern, expected) => {
  expect(verdict(pattern)).toBe(expected);
});
