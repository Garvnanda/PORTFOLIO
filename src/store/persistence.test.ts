import { describe, expect, it } from 'vitest';
import { SECTIONS } from '../content/portfolio';
import { nextStop, readLogbook, withLanding } from './useLogbook';
import { readSettings } from './useSettings';

describe('stored state', () => {
  it('falls back field by field on anything it does not recognise', () => {
    for (const junk of [null, undefined, 7, 'x', [], {}]) {
      expect(readSettings(junk).quality).toBe('auto');
      expect(readLogbook(junk)).toEqual({
        flights: 0,
        best: [null, null, null, null],
        read: SECTIONS.map(() => false),
        tried: [],
      });
    }
    const s = readSettings({ quality: 'ultra', hud: false, speed: 'high', time: 'night', weather: 'snow', live: 1 });
    expect(s).toMatchObject({ quality: 'auto', hud: false, speed: 'high', time: 'night', weather: 'clear', live: false });
    const b = readLogbook({ flights: 3, best: [90, 'no', 900], read: [true, 1] });
    expect(b).toEqual({ flights: 3, best: [90, null, null, null], read: SECTIONS.map((_, i) => i === 0), tried: [] });
  });

  it('goes on to the first place that has not been read, and round again after that', () => {
    const book = readLogbook({ read: [true, true, true] }); // ABOUT, SKILLS and PROJECTS: the first two pads
    expect(nextStop(book, 0)).toBe(2);
    expect(nextStop(book, 3)).toBe(2);
    expect(nextStop(readLogbook({ read: SECTIONS.map(() => true) }), 3)).toBe(0);
  });

  it('counts every landing and keeps only the best score', () => {
    let book = withLanding(readLogbook(null), 2, 60);
    book = withLanding(book, 2, 40);
    expect(book.flights).toBe(2);
    expect(book.best).toEqual([null, null, 60, null]);
  });
});
