import { describe, expect, it } from 'vitest';
import { readLogbook, withLanding } from './useLogbook';
import { readSettings } from './useSettings';

describe('stored state', () => {
  it('falls back field by field on anything it does not recognise', () => {
    for (const junk of [null, undefined, 7, 'x', [], {}]) {
      expect(readSettings(junk).quality).toBe('auto');
      expect(readLogbook(junk)).toEqual({
        flights: 0,
        best: [null, null, null, null],
        stamps: [false, false, false, false],
      });
    }
    const s = readSettings({ quality: 'ultra', hud: false, speed: 'high' });
    expect(s).toMatchObject({ quality: 'auto', hud: false, speed: 'high' });
    const b = readLogbook({ flights: 3, best: [90, 'no', 900], stamps: [true, 1] });
    expect(b).toEqual({ flights: 3, best: [90, null, null, null], stamps: [true, false, false, false] });
  });

  it('counts every landing and keeps only the best score', () => {
    let book = withLanding(readLogbook(null), 2, 60);
    book = withLanding(book, 2, 40);
    expect(book.flights).toBe(2);
    expect(book.best).toEqual([null, null, 60, null]);
  });
});
