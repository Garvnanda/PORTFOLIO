import { expect, test } from 'vitest';
import raw from '../index.html?raw';
import { dressed } from './built';
import data from './content/portfolio.json';
import { cardOf, HOURS, INK, PAPER, SLATE, SUN } from './palette';

const html = dressed(raw, data);
const css = (block: string, name: string) => html.match(new RegExp(`${block}\\s*{[^}]*--${name}: (#[0-9a-f]{6})`))?.[1];

test('the document has the same colours as the code', () => {
  for (const [hour, { side, middle }] of Object.entries(HOURS)) {
    const block = hour === 'night' ? 'html' : `html\\[data-hour='${hour}'\\]`;
    expect([hour, css(block, 'side'), css(block, 'middle')]).toEqual([hour, side, middle]);
  }
  expect(['paper', 'ink', 'slate', 'sun'].map((n) => css('html', n))).toEqual([PAPER, INK, SLATE, SUN]);
});

test('the document has the words, the hour and the colours of the owner, and nothing left to fill in', () => {
  const site = { title: 'A & "B"', description: '<d>', share: 's' };
  const page = dressed(raw, { site, start: { hour: 'dusk' }, colours: { sun: '#00ff00' } });
  expect(page).toContain('<title>A &amp; &quot;B&quot;</title>');
  expect(page).toContain('content="&lt;d&gt;"');
  expect(page).toContain('<html lang="en" data-hour="dusk">');
  expect(page).toContain('--sun: #00ff00;');
  expect(page).not.toMatch(/%\w+%/);
  expect(dressed(raw, { site })).toContain('<html lang="en" data-hour="night">');
});

test('no two cards next to each other are alike, all the way round', () => {
  for (const of of [2, 3, 4, 5, 6, 7, 8, 10]) {
    for (let i = 0; i < of; i++) expect(cardOf(i, of)[0]).not.toBe(cardOf((i + 1) % of, of)[0]);
  }
});
