import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import file from '../src/content/portfolio.json?raw';
import { CONTROLS } from '../src/content/cockpit';
import { BUILT } from '../src/built';
import type { Own } from '../src/content/portfolio';
import { check, CITY_FITS, COLOUR_NAMES, GROUP_KEYS, inspect, LINES, PROJECT_KEYS, quietest, SCRIPT } from './check';
import { desk } from './server';

const real = JSON.parse(file);
const but = (change: (c: typeof real) => void) => {
  const c = structuredClone(real);
  change(c);
  return c;
};
const said = (c: unknown) => inspect(c).problems.map((p) => `${p.stop ? 'stop' : 'note'} ${p.part}: ${p.text}`);

describe('the content file', () => {
  it('is one the panel would save, and saving it changes nothing', () => {
    expect(said(real).filter((s) => s.startsWith('stop'))).toEqual([]);
    expect(`${JSON.stringify(inspect(real).content, null, 2)}\n`).toBe(file.replaceAll('\r\n', '\n'));
  });
});

describe('what is wrong with it', () => {
  it('stops what the site cannot start with', () => {
    for (const part of ['education', 'experience', 'projects', 'awards', 'skills', 'contact']) {
      expect(said(but((c) => (c[part] = []))), part).toContain(`stop ${part}: The site needs at least one here that is not hidden`);
      expect(said(but((c) => c[part].forEach((v: { hidden?: boolean }) => (v.hidden = true)))), part).toContain(`stop ${part}: The site needs at least one here that is not hidden`);
    }
    expect(said(but((c) => (c.band = [' '])))).toContain('stop skills: The start screen needs at least one word');
    expect(said(but((c) => (c.profile.name = '  ')))).toContain('stop about: "name" is empty');
    expect(said(but((c) => (c.profile.name = 'Q. Nanda')))).toContain('stop about: Your name cannot have Q . in it: there is no 3D letter for that yet');
  });

  it('stops a name that is there twice, or not at all', () => {
    expect(said(but((c) => (c.projects[1].name = c.projects[0].name)))[0]).toMatch(/^stop projects: Two projects are called/);
    expect(said(but((c) => c.skills[1].skills.push(c.skills[0].skills[0])))[0]).toMatch(/^stop skills: .* is in there twice$/);
    expect(said(but((c) => (c.awards[0].event = '')))).toContain('stop awards: Number 1: "event" is empty. Fill it in, or hide this one');
    expect(said(but((c) => Object.assign(c.awards[0], { event: '', hidden: true }))).filter((s) => s.startsWith('stop'))).toEqual([]);
    expect(said(but((c) => (c.contact[1].value = ' ')))).toContain('stop contact: Number 2: "shown as" is empty. Fill it in, or hide this one');
  });

  it('stops a link that leads nowhere, or runs something', () => {
    for (const href of ['github.com/x', 'javascript:alert(1)', 'https://a b']) expect(said(but((c) => (c.projects[0].links = [{ label: 'X', href }])))[0], href).toMatch(/^stop projects: The link of "X"/);
    for (const href of ['', 'https://a.b/c', 'mailto:a@b.c']) expect(said(but((c) => (c.projects[0].links = [{ label: 'X', href }]))), href).toEqual(said(real));
  });

  it('only mentions what the site gets along with', () => {
    expect(said(but((c) => (c.projects[0].skills = ['Knitting'])))).toContain('note projects: Anchor: "Knitting" is not in Skills');
    expect(said(but((c) => (c.projects[0].hidden = true))).filter((s) => s.startsWith('note awards'))).toHaveLength(2);
    expect(said(but((c) => (c.projects = Array.from({ length: 13 }, (_, i) => ({ ...c.projects[0], name: `P${i}` })))))[0]).toMatch(/^note projects: The cockpit has keys for the first 12/);
  });

  const own = (name: string, more: object = {}): Own => ({ name, pad: null, entries: [{ what: 'One', where: '', when: '', body: [], image: '', links: [] }], ...more });

  it('takes a section of the owner, once there is something in it', () => {
    const problems = (...all: Own[]) => said(but((c) => (c.own = all))).filter((s) => s.startsWith('stop'));
    expect(problems(own('Volunteering'), own('Talks', { pad: 3 }))).toEqual([]);
    expect(problems(own('', { entries: [] }))).toEqual(['stop own: Number 1: "name" is empty. Fill it in, or hide this one', 'stop own: The new one: there is nothing in it yet. Add an entry, or hide it']);
    expect(problems(own('', { entries: [], hidden: true }))).toEqual([]);
    expect(problems(own('Talks', { entries: [...own('').entries, { ...own('').entries[0], what: '', links: [{ label: 'X', href: 'x.y' }] }] }))).toEqual([
      'stop own: Talks, number 2: "what" is empty. Fill it in, or hide this one', 'stop own: The link of "X" has to start with https:// or mailto:',
    ]);
    // They would have the same address, and the search in the cockpit goes by the name.
    expect(problems(own('Talks'), own('talks'))).toEqual(['stop own: There is a section called "talks" already']);
    expect(problems(own('Talks'), own('Achievements'))).toEqual(['stop own: There is a section called "Achievements" already']);
    expect(problems(own('A name that is far too long for it'))[0]).toMatch(/the name has 34 letters. 24 is the most/);
    const many = Array.from({ length: CITY_FITS + 1 }, (_, i) => own(`N${i}`, { pad: 1 }));
    expect(problems(...many)).toEqual([`stop own: The city has room for ${CITY_FITS} of them. Show the others on the page only`]);
    expect(problems(...many.slice(1), { ...many[0], pad: null })).toEqual([]);
    expect(problems(own('X', { pad: 4 }))).toEqual(['stop own: Something here is too long']);
  });

  it('goes to the place with the least to read, and what is added there counts', () => {
    const bare = but((c) => {
      for (const part of ['education', 'experience', 'projects', 'awards', 'contact']) c[part] = c[part].slice(0, 1);
      c.awards[0].note = 'x'.repeat(3000);
      c.education[0].body = [];
      c.experience[0].body = ['x'.repeat(2000)];
      c.experience[0].hidden = true;
    });
    expect(quietest(bare)).toBe(1);
    const talks = own('Talks', { pad: 1, entries: [{ ...own('').entries[0], body: ['x'.repeat(4000)] }] });
    expect(quietest({ ...bare, own: [talks] })).not.toBe(1);
    // It does not count itself, and nothing that is hidden or on the page only.
    expect(quietest({ ...bare, own: [talks] }, talks)).toBe(1);
    for (const as of [{ hidden: true }, { pad: null }]) expect(quietest({ ...bare, own: [{ ...talks, ...as }] })).toBe(1);
  });

  it('keeps of the pilot, the start and the colours only what is not as it was built', () => {
    const kept = (c: object) => {
      const { start, colours, pilot } = inspect(but((all) => Object.assign(all, c))).content as Record<string, unknown>;
      return { start, colours, pilot };
    };
    const none = { start: undefined, colours: undefined, pilot: undefined };
    expect(kept({ start: { hour: 'night', view: 'first' }, colours: { ...BUILT }, pilot: { ...LINES } })).toEqual(none);
    expect(kept({ start: { hour: 'day', view: 'first' }, colours: { ...BUILT, sun: '#FF0000' }, pilot: { ...LINES, again: ' ', nobody: 'x' } })).toEqual({ start: { hour: 'day' }, colours: { sun: '#ff0000' }, pilot: { again: '' } });
    for (const c of [{ start: { hour: 'noon' } }, { start: { view: 'stand' } }, { colours: { sun: 'red' } }]) expect(said(but((all) => Object.assign(all, c)))[0], JSON.stringify(c)).toMatch(/^stop look: /);
  });

  it('says so when a colour cannot be read on another, or a line has more than fits', () => {
    const about = (part: string, c: object) => said(but((all) => Object.assign(all, { colours: undefined, pilot: undefined }, c))).filter((s) => s.includes(` ${part}: `));
    expect(about('look', {})).toEqual([]);
    expect(about('look', { colours: { ink: '#ddd8cc' } })[0]).toMatch(/^note look: "dark" on "light" is hard to read\. They are 1\.\d to 1 apart, and it takes 4\.5$/);
    expect(about('look', { colours: { dayMiddle: '#c0ccd4' } })).toHaveLength(1);
    expect(about('pilot', { pilot: { score: '{score} of 100', 'found.25': '{left} left' } })).toEqual([]);
    expect(about('pilot', { pilot: { score: '{marks}', ride: 'a'.repeat(141) } })).toEqual([
      'note pilot: "{marks}": nothing is filled in for {marks} here, so visitors see it like that', expect.stringMatching(/^note pilot: "a+\.\." has 141 letters\. Over 140 is a lot/),
    ]);
  });

  it('has a field for every line of the pilot, and a name for every colour', () => {
    expect(SCRIPT.flatMap(([, lines]) => Object.keys(lines)).sort()).toEqual(Object.keys(LINES).sort());
    expect(Object.keys(COLOUR_NAMES)).toEqual(Object.keys(BUILT));
  });

  it('counts the keys there are', () => {
    const acts = Object.values(CONTROLS).map((c) => c.act);
    expect(acts.filter((a) => 'open' in a && a.open === 'projects' && a.item !== undefined)).toHaveLength(PROJECT_KEYS);
    expect(acts.filter((a) => 'show' in a && a.show === 'group')).toHaveLength(GROUP_KEYS);
  });

  it('drops spaces, empty lines and what does not belong there', () => {
    const { content } = inspect(but((c) => Object.assign(c.projects[0], { name: ' Anchor ', body: ['One', '', '  '], links: [{ label: '', href: '' }], hidden: false, extra: 1 })));
    expect(content?.projects[0]).toMatchObject({ name: 'Anchor', body: ['One'], links: [] });
    expect(JSON.stringify(content?.projects[0])).not.toMatch(/hidden|extra/);
    expect(inspect({}).content).toBeNull();
    expect(check(content!).some((p) => p.stop)).toBe(false);
  });
});

describe('the server of the panel', () => {
  let root: string;
  let server: Server;
  let url: string;
  let cookie: string;
  let panel: ReturnType<typeof desk>;
  const WEBP = Buffer.from('RIFF\0\0\0\0WEBPVP8 ', 'latin1');
  const PDF = Buffer.from('%PDF-1.7 mine');
  const on = (path: string) => join(root, path);
  const saved = () => JSON.parse(readFileSync(on('src/content/portfolio.json'), 'utf8'));

  const ask = async (what: string, body: unknown = {}, headers: Record<string, string> = {}) => {
    const reply = await fetch(`${url}/admin/api/${what}`, { method: 'POST', body: Buffer.isBuffer(body) ? new Uint8Array(body) : JSON.stringify(body), headers: { origin: url, cookie, ...headers } });
    cookie = reply.headers.get('set-cookie')?.split(';')[0] ?? cookie;
    return { status: reply.status, ...((await reply.json()) as { [key: string]: never } & { error: string; base: string; url: string }) };
  };

  beforeEach(async () => {
    root = mkdtempSync(join(tmpdir(), 'panel-'));
    mkdirSync(on('src/content'), { recursive: true });
    mkdirSync(on('public'));
    writeFileSync(on('src/content/portfolio.json'), file);
    writeFileSync(on('public/resume.pdf'), '%PDF-1.7 old');
    panel = desk(root);
    server = createServer((req, res) => panel.handle(req, res, () => res.writeHead(404).end('{}')));
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    cookie = '';
  });
  afterEach(() => {
    vi.useRealTimers();
    server.close();
    rmSync(root, { recursive: true, force: true });
  });
  const enter = () => ask('choose', { password: 'long enough' });

  it('gives nothing without the password, and keeps no copy of it that can be read', async () => {
    expect(await ask('state')).toEqual({ status: 200, open: false, first: true });
    for (const what of ['draft', 'save', 'discard', 'lock', 'file']) expect((await ask(what)).status, what).toBe(401);
    expect(await ask('choose', { password: 'short' })).toMatchObject({ status: 400 });
    expect(await enter()).toMatchObject({ status: 200, open: true, content: real });
    expect(readFileSync(on('.env.admin.local'), 'utf8')).toMatch(/^ADMIN=[0-9a-f]{32}:[0-9a-f]{128}\n$/);

    cookie = '';
    expect(await ask('state')).toEqual({ status: 200, open: false, first: false });
    expect((await ask('choose', { password: 'another one' })).status).toBe(409);
    expect((await ask('login', { password: 'long enough' })).status).toBe(200);
    await ask('lock');
    expect((await ask('save')).status).toBe(401);
  });

  it('makes whoever guesses wait', async () => {
    await enter();
    cookie = '';
    for (let i = 0; i < 5; i++) expect((await ask('login', { password: `guess ${i}` })).status).toBe(401);
    expect(await ask('login', { password: 'long enough' })).toMatchObject({ status: 429, error: expect.stringMatching(/^Too many wrong tries. Wait \d+ seconds$/) });
    vi.useFakeTimers({ now: Date.now() + 61_000, toFake: ['Date'] });
    expect((await ask('login', { password: 'long enough' })).status).toBe(200);
  });

  it('does not listen to other pages in the same browser', async () => {
    await enter();
    for (const origin of ['https://example.com', 'null', url.replace('127.0.0.1', 'localhost')]) expect((await ask('state', {}, { origin })).status, origin).toBe(403);
    // A name that somebody else has pointed at this laptop. `fetch` does not let one say so.
    const status = await new Promise((done) => {
      const to = new URL(url);
      request({ port: to.port, host: to.hostname, path: '/admin/api/state', method: 'POST', headers: { host: `evil.test:${to.port}`, origin: `http://evil.test:${to.port}` } }, (res) => done(res.resume().statusCode)).end('{}');
    });
    expect(status).toBe(403);
  });

  it('shows what is typed, and writes only when it is saved', async () => {
    const { base } = await enter();
    expect(await ask('draft', { content: but((c) => (c.profile.name = 'Somebody')), base })).toMatchObject({ shown: true });
    expect(JSON.parse(panel.draft()!).profile.name).toBe('Somebody');
    // What the site could not start with is kept for the panel, and not shown.
    expect(await ask('draft', { content: but((c) => (c.projects = [])), base })).toMatchObject({ shown: false });
    expect(JSON.parse(panel.draft()!).projects).toHaveLength(real.projects.length);
    expect(await ask('state')).toMatchObject({ content: { projects: [] }, saved: real });
    expect(saved()).toEqual(real);

    expect(await ask('save', { content: but((c) => (c.projects = [])), base })).toMatchObject({ status: 400 });
    expect(saved()).toEqual(real);
    const after = await ask('save', { content: but((c) => (c.profile.name = ' Somebody ')), base });
    expect(saved()).toEqual(but((c) => (c.profile.name = 'Somebody')));
    expect(panel.draft()).toBeNull();

    // Twice from the same old copy: the second would undo what came in between.
    expect((await ask('save', { content: real, base })).status).toBe(409);
    expect((await ask('save', { content: real, base: after.base })).status).toBe(200);
    expect(saved()).toEqual(real);
  });

  it('does not save what was typed over a file that is no longer there', async () => {
    const { base } = await enter();
    const mine = but((c) => (c.profile.name = 'Typed'));
    await ask('draft', { content: mine, base });
    writeFileSync(on('src/content/portfolio.json'), JSON.stringify(but((c) => (c.profile.name = 'Pulled'))));
    // Not even after the panel has been opened again: what is typed is still there, and so is what it was typed over.
    const again = await ask('state');
    expect(again).toMatchObject({ content: { profile: { name: 'Typed' } }, base });
    expect((await ask('save', { content: mine, base: again.base })).status).toBe(409);
    expect(saved().profile.name).toBe('Pulled');
    expect(await ask('discard')).toMatchObject({ content: { profile: { name: 'Pulled' } } });
    // And what is as it was is not something typed.
    await ask('draft', { content: saved(), base: 'x' });
    expect((await ask('state')).base).not.toBe('x');
  });

  it('keeps an upload until it is saved, and takes away what is no longer used', async () => {
    let { base } = await enter();
    expect((await ask('file?name=x', Buffer.from('<script>'))).status).toBe(415);
    const picture = await ask('file?name=My%20..%2F%20Project!', WEBP);
    expect(picture.url).toMatch(/^\/projects\/my-project-[0-9a-f]{6}\.webp$/);
    const there = on(`public${picture.url}`);
    expect(existsSync(there)).toBe(false);
    expect((await fetch(url + picture.url)).headers.get('content-type')).toBe('image/webp');
    await ask('file?name=cv', PDF);
    expect(readFileSync(on('public/resume.pdf'), 'utf8')).toBe('%PDF-1.7 old');

    ({ base } = await ask('save', { content: but((c) => (c.projects[0].image = picture.url)), base }));
    expect(readFileSync(there)).toEqual(WEBP);
    expect(readFileSync(on('public/resume.pdf'), 'utf8')).toBe('%PDF-1.7 mine');

    // Hidden is not gone. Nothing outside its own files is touched, whatever a field says.
    ({ base } = await ask('save', { content: but((c) => Object.assign(c.projects[0], { image: picture.url, hidden: true })), base }));
    expect(existsSync(there)).toBe(true);
    // In a section of the owner's own as well.
    const mine = { name: 'Talks', pad: null, entries: [{ what: 'One', where: '', when: '', body: [], image: picture.url, links: [] }] };
    ({ base } = await ask('save', { content: but((c) => (c.own = [mine])), base }));
    expect(existsSync(there)).toBe(true);
    ({ base } = await ask('save', { content: but((c) => (c.projects[0].image = '/../src/content/portfolio.json')), base }));
    expect(existsSync(there)).toBe(false);
    ({ base } = await ask('save', { content: but((c) => (c.profile.cv = '')), base }));
    expect(existsSync(on('src/content/portfolio.json'))).toBe(true);
    expect(existsSync(on('public/resume.pdf'))).toBe(false);
    expect(await ask('save', { content: real, base })).toMatchObject({ status: 400, error: 'The file /resume.pdf is gone. Choose it again' });
  });
});
