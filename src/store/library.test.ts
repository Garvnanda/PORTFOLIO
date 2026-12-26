import { expect, test, vi } from 'vitest';

const post = (what: string) => ({ what, where: 'Somewhere', when: 'Then', body: ['PLACEHOLDER'] });
const project = (name: string, skills: string[], body = '') => ({ name, year: '', summary: '', role: '', body: [body], skills, links: [], image: '' });
vi.mock('../content/portfolio', async (original) => ({
  ...(await original<object>()),
  PROJECTS: [project('Weather map', ['Rust', 'SQL'], 'It talks to a compass.'), project('PLACEHOLDER', ['rust'])],
  SKILLS: [{ name: 'Languages', skills: ['Rust', 'SQL', 'PLACEHOLDER'] }],
  EXPERIENCE: [post('Compass maker')],
  EDUCATION: [post('PLACEHOLDER')],
  AWARDS: ['Winner', 'Winner', '1st Runner-Up', 'Finalist'].map((what) => ({ what, event: 'A race', by: '', note: '', when: '', project: '' })),
}));
const { CAREER, ENTRIES, find, HOLDS, skillName, usedIn } = await import('./library');
const names = (typed: string) => find(typed).map((e) => e.name);

test('what is not written yet has a stand-in, never the word itself', () => {
  expect(ENTRIES.projects.map((e) => e.name)).toEqual(['Weather map', 'PROJECT 2']);
  expect(CAREER.map((e) => e.name)).toEqual(['Compass maker', 'STUDY 1']);
  expect([skillName(1), skillName(2), skillName(99)]).toEqual(['SQL', 'SKILL 3', 'SKILL 100']);
});

test('each place says what is kept there', () => {
  expect(HOLDS).toEqual(['profile, 3 skills', '1 study, 1 job', '2 projects', '2 hackathon wins, 1 runner-up place, 1 other award, how to get in touch']);
});

test('a search finds every word typed, wherever it is written, names first', () => {
  expect(names('compass')).toEqual(['Compass maker', 'Weather map']);
  expect(names('  WEATHER   sql ')).toEqual(['Weather map']);
  expect(names('weather cobol')).toEqual([]);
  expect(find('   ')).toEqual([]);
  expect(find('e', 2)).toHaveLength(2);
});

test('a skill leads to the projects it was used in, however it is spelled there', () => {
  expect(usedIn('Rust').map((e) => e.item)).toEqual([0, 1]);
  expect(usedIn('')).toEqual([]);
});
