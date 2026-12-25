import { expect, test } from 'vitest';
import html from '../index.html?raw';
import { cardOf, HOURS, INK, PAPER, SLATE, SUN } from './palette';

const css = (block: string, name: string) => html.match(new RegExp(`${block}\\s*{[^}]*--${name}: (#[0-9a-f]{6})`))?.[1];

/** How light it is, as WCAG has it. */
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

test('the document has the same colours as the code', () => {
  for (const [hour, { side, middle }] of Object.entries(HOURS)) {
    const block = hour === 'night' ? 'html' : `html\\[data-hour='${hour}'\\]`;
    expect([hour, css(block, 'side'), css(block, 'middle')]).toEqual([hour, side, middle]);
  }
  expect(['paper', 'ink', 'slate', 'sun'].map((n) => css('html', n))).toEqual([PAPER, INK, SLATE, SUN]);
});

test('all of it can be read', () => {
  for (const { side } of Object.values(HOURS)) expect(contrast(PAPER, side)).toBeGreaterThan(5.5);
  for (let i = 0; i < 3; i++) expect(contrast(...(cardOf(i, 9) as [string, string]))).toBeGreaterThan(7);
});

test('no two cards next to each other are alike, all the way round', () => {
  for (const of of [2, 3, 4, 5, 6, 7, 8, 10]) {
    for (let i = 0; i < of; i++) expect(cardOf(i, of)[0]).not.toBe(cardOf((i + 1) % of, of)[0]);
  }
});
