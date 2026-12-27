import { beforeEach, expect, test, vi } from 'vitest';
import file from '../content/portfolio.json';
import { COLUMNS, ROWS } from '../scene/board';

const heard: string[] = [];
vi.mock('../audio/sound', () => ({ playSwitch: () => {}, playFound: () => {}, playVoice: () => {}, playCallout: () => {}, readAloud: (text: string) => (heard.push(text), true) }));

/** Sections the owner adds, everywhere they turn up. There are none in the content as it is, so here it has some. */
const entry = (what: string, more: object = {}) => ({ what, where: '', when: '', body: [], image: '', links: [], ...more });
const own = (name: string, pad: number | null, ...entries: object[]) => ({ name, pad, entries: entries.length ? entries : [entry('Something')] });

async function site(...all: object[]) {
  vi.resetModules();
  vi.doMock('../content/portfolio.json', () => ({ default: { ...file, own: all } }));
  const content = await import('../content/portfolio');
  const library = await import('./library');
  const { BOARDS } = await import('../scene/terminalPlan');
  return { ...content, ...library, BOARDS };
}
beforeEach(() => vi.resetModules());

test('without any, the city is as it was built', async () => {
  const { SECTIONS, STANDING, BOARDS } = await site();
  expect(SECTIONS).toEqual(STANDING);
  expect(BOARDS.flat().every((r) => !r.open?.section.startsWith('my-'))).toBe(true);
});

test('one in the city is a section like the others, and one that is not is nowhere in it', async () => {
  const s = await site(own('Open Source', 3, entry('A fix for Vite', { where: 'GitHub', body: ['It was a comma.'] }), entry('Another')), own('Hobbies', null, entry('Chess')));
  expect(s.SECTIONS.slice(s.STANDING.length)).toEqual([{ id: 'my-open-source', label: 'OPEN SOURCE', pad: 3 }]);
  expect(s.OWN.map((o) => o.id)).toEqual(['my-open-source', 'my-hobbies']);
  expect(s.ENTRIES['my-open-source'].map((e) => [e.name, e.note])).toEqual([['A fix for Vite', 'GitHub'], ['Another', '']]);
  expect(s.ENTRIES['my-hobbies']).toBeUndefined();
  expect(s.pageOf('my-open-source')).toBe('awards');
  expect(s.HOLDS[3]).toMatch(/, how to get in touch, Open Source$/);
  expect(s.find('vite comma')).toEqual([s.ENTRIES['my-open-source'][0]]);
  expect(s.find('open source another')).toEqual([s.ENTRIES['my-open-source'][1]]);
  expect(s.find('chess')).toEqual([]);
});

test('at whatever place they are, the board has room for all of them and says so of the rest', async () => {
  for (const pad of [0, 1, 2, 3]) {
    for (const many of [1, 2, 4]) {
      const { BOARDS, ENTRIES } = await site(...Array.from({ length: many }, (_, i) => own(`Of mine ${i}`, pad)));
      const board = BOARDS[pad];
      expect(BOARDS.every((b) => b.length === ROWS), `${many} at ${pad}`).toBe(true);
      for (const r of board) {
        expect(r.text.length).toBeLessThanOrEqual(COLUMNS);
        if (r.open) expect(ENTRIES[r.open.section][r.open.item]).toBeDefined();
      }
      const [others, mine] = [board.slice(0, ROWS - many), board.slice(ROWS - many)];
      expect(mine.map((r) => r.open)).toEqual(Array.from({ length: many }, (_, i) => ({ section: `my-of-mine-${i}`, item: 0 })));
      expect(mine[0].text).toBe('OF MINE 0'.padEnd(COLUMNS - 1) + '1');
      expect(others[0].text.trim()).not.toBe('');
      expect(others.every((r) => !r.open?.section.startsWith('my-'))).toBe(true);
      if (pad === 0) expect(others.at(-1)!.text).toMatch(/^SKILLS /);
      const all = pad === 1 ? file.education.length + file.experience.length : pad === 2 ? file.projects.length : 0;
      if (all > others.length) expect(others.at(-1)!.text).toContain(`AND ${all - others.length + 1} MORE`);
    }
  }
});

test('it is read aloud, opened by its name, and turned to with the knob', async () => {
  await site(own('Open Source', 3, entry('A fix for Vite', { when: '2026', body: ['It was a comma.'] })));
  const { useGame } = await import('./useGame');
  const { cduLines, operate, useCockpit } = await import('./useCockpit');
  const { hasRead, useLogbook } = await import('./useLogbook');
  useGame.setState({ phase: 'landed', view: 'first', pad: 0, onPad: true });
  useCockpit.setState({ page: 'find', scratch: 'vite' });
  operate(280);
  expect(cduLines('find')[0]?.text).toBe('A FIX FOR VITE');
  operate(227);
  expect(useGame.getState()).toMatchObject({ phase: 'page', section: 'my-open-source', item: 0, pad: 3 });
  // The others at that place are on the same page.
  for (const id of ['my-open-source', 'awards', 'contact'] as const) expect(hasRead(useLogbook.getState(), id)).toBe(true);
  expect(hasRead(useLogbook.getState(), 'projects')).toBe(false);
  operate(296); // SAY
  expect(heard).toEqual(['A fix for Vite. 2026. It was a comma.']);
  operate(91); // the knob for the sections: from the last one round to the first, and back
  expect(useGame.getState().section).toBe('about');
  operate(91, -1);
  expect(useGame.getState().section).toBe('my-open-source');
});
