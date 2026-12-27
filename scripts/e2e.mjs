/**
 * Drives the real site in a real Chrome and checks what unit tests cannot: that the
 * keys, phases, menus and fallbacks work together. `npm run test:e2e`.
 *
 *   node scripts/e2e.mjs [name filter]
 *
 * Uses the Chrome already installed (set CHROME to point elsewhere) and a development
 * build in node_modules/.tmp, because the `window.__flight` handles only exist in one.
 */
import { existsSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';
import { FIRST } from '../src/built.ts';
import { CONTROLS as COCKPIT } from '../src/content/cockpit.ts';
import { ASK, LOWER_PANEL, TOUR } from '../src/content/discover.ts';
import { LINES, OWN, PLACES as NAMES, PROJECTS, SECTIONS, SKY_AT, START } from '../src/content/portfolio.ts';
import { PILOT, STORY, WAYS } from '../src/content/story.ts';
import { PADS } from '../src/sim/pad.ts';
import { SEAT, VIEW_ORDER, VIEWS } from '../src/scene/views.ts';

const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
const OUT = 'node_modules/.tmp/e2e';
const WATER_LEVEL = -2.4; // m, as in sim/site.ts, which plain Node cannot load
const GPU = ['--headless=new', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
const PARALLEL = 3;

const cases = [];
const test = (name, run, options = {}) => cases.push({ name, run, options });
const ok = (value, message) => {
  if (!value) throw new Error(message);
};
const near = (a, b, by, message) => ok(Math.abs(a - b) <= by, `${message}: ${a} is not within ${by} of ${b}`);

/** Everything a case needs, in terms of the game rather than the DOM. */
function pilot(page) {
  const self = {
    page,
    game: () =>
      page.evaluate(() => {
        const s = window.__game.getState();
        return { phase: s.phase, pad: s.pad, chosen: s.chosen, prompt: s.prompt, grade: s.lastGrade, onPad: s.onPad, view: s.view, section: s.section, item: s.item, caption: s.caption, tier: s.autoTier };
      }),
    flight: () => page.evaluate(() => ({ ...window.__flight, pos: { ...window.__flight.pos } })),
    phase: (name, timeout = 30000) =>
      page.waitForFunction((n) => window.__game?.getState().phase === n, name, { timeout, polling: 50 }),
    wait: (ms) => page.waitForTimeout(ms),
    key: async (key, ms = 0) => {
      await page.keyboard.down(key);
      await page.waitForTimeout(ms || 40);
      await page.keyboard.up(key);
    },
    put: (x, y, z, more = {}) =>
      page.evaluate(
        ([x, y, z, more]) => {
          const f = window.__flight;
          for (const k of ['speed', 'latSpeed', 'vs', 'pitch', 'roll', 'heading', 'collective']) f[k] = 0;
          Object.assign(f, more);
          Object.assign(f.pos, { x, y, z });
          Object.assign(f.prevPos, { x, y, z });
          f.onGround = false;
        },
        [x, y, z, more],
      ),
    /** The pilot's line, in the owner's words if there are any. One that is empty is not said. */
    async hears(at, words = {}) {
      const line = LINES[at] ?? at.split('.').reduce((o, key) => o[key], PILOT);
      if (line) await page.getByText(line.replace(/\{(\w+)\}/g, (_, key) => words[key])).first().waitFor();
    },
    /** Through the start screen, the story and the choice of view, and into the seat. `way` is one of `WAYS`. */
    async boot(way = 'guided') {
      await page.locator('.boot__enter').first().click();
      await page.locator('.page__on').click();
      // All of this is about the seat, also when the owner has a visit begin elsewhere.
      if (START.view !== FIRST.view) await page.locator('.boot__seats button').first().click();
      await page.locator('.page__on').click();
      await page.locator('.boot__ways button', { hasText: WAYS.find((w) => w.id === way).name }).click();
      await self.phase('landed');
      await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 5000 });
      // In the seat it is asked whether to be shown the buttons.
      const no = page.locator('.tour button', { hasText: ASK.no });
      if (await no.count()) await no.click();
    },
    /** Flown by the pilot, with the first page read and closed: on the pad, and asked where to. */
    async driven() {
      await self.boot('ride');
      await self.explore('about');
      await page.keyboard.press('Escape');
      await self.phase('landed');
    },
    /** Landed, and the place opened: by key for whoever flew here, and by itself for whoever was flown. */
    async explore(section) {
      await self.phase('landed', 40000);
      if (await self.byHand()) {
        await page.waitForSelector('text=to explore this helipad');
        await self.key('Space');
      }
      await self.reading(section);
    },
    /** The word across the start screen, all of it in the window and over what can be pressed. */
    async wordSeen() {
      const box = await page.evaluate(() => {
        const up = window.__scene.getObjectsByProperty('visible', true).filter((o) => /^word-/.test(o.name));
        const { geometry } = up[0];
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox;
        const ends = [min, max].map((v) => up[0].localToWorld(v.clone()).project(window.__camera));
        const [foot, top] = ends.map((v) => ((1 - v.y) / 2) * window.innerHeight);
        const signs = Math.min(...[...document.querySelectorAll('.boot__enter')].map((b) => b.getBoundingClientRect().top));
        return { up: up.map((o) => o.name).join(), left: ends[0].x, right: ends[1].x, top, foot, signs };
      });
      ok(box.left > -1 && box.right < 1 && box.right - box.left > 1.2, `the word is from ${box.left} to ${box.right} of the window`);
      ok(box.top > 0 && box.foot < box.signs, `the word is ${box.top} to ${box.foot} px down, and the buttons start at ${box.signs}`);
      return box.up;
    },
    menu: () => page.locator('.bar__menu').click(),
    /** One of the choices in the menu. */
    async pick(name) {
      await self.menu();
      await page.locator('.menu').getByText(new RegExp(`^${name}$`, 'i')).first().click();
      await self.menu();
    },
    /** The same, and then in the air with the controls in hand, seen from the seat. */
    async start() {
      await self.boot();
      await page.evaluate(() => window.__game.getState().choose('first'));
      await self.key('KeyR');
      await self.phase('flying');
      await page.waitForFunction(() => !window.__cockpit.state.getState().auto, null, { timeout: 5000 });
    },
    /** One key at a time, and late with it: whoever can do this has never flown anything. As in `sim/flying.test.ts`. */
    async fly(to, seconds = 80) {
      const pad = PADS[to];
      let down = null;
      for (const end = Date.now() + seconds * 1000; Date.now() < end; await page.waitForTimeout(150)) {
        const { phase } = await self.game();
        const f = await self.flight();
        const far = Math.hypot(pad.x - f.pos.x, pad.z - f.pos.z);
        let off = Math.atan2(pad.x - f.pos.x, pad.z - f.pos.z) - f.heading;
        off = Math.atan2(Math.sin(off), Math.cos(off));
        let next;
        if (phase !== 'flying') next = null;
        else if (f.pos.y < pad.elevation + 18 && far > 20) next = 'KeyE';
        else if (far > 7 && Math.abs(off) > 0.2) next = off > 0 ? 'KeyA' : 'KeyD';
        else if (far < 9) next = 'KeyQ';
        else next = f.speed > 4 + far * 0.2 ? 'KeyS' : 'KeyW';
        if (next !== down) {
          if (down) await page.keyboard.up(down);
          if (next) await page.keyboard.down(next);
          down = next;
        }
        if (!next) return;
      }
      if (down) await page.keyboard.up(down);
      throw new Error(`still in the air after ${seconds}s`);
    },
    byHand: () => page.evaluate(() => !window.__cockpit.state.getState().auto),
    /** Where a point of the aircraft is on the screen, in CSS pixels. */
    place: (point, mesh = 'controls') =>
      page.evaluate(
        ([m, mesh]) => {
          const v = window.__camera.position.clone().fromArray(m).applyMatrix4(window.__scene.getObjectByName(mesh).matrixWorld).project(window.__camera);
          return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
        },
        [point, mesh],
      ),
    /** The page is up. */
    async reading(section, timeout = 8000) {
      await page.waitForFunction((id) => { const g = window.__game.getState(); return g.phase === 'page' && g.section === id; }, section, { timeout });
      await page.waitForSelector('.page');
    },
    /** Where the panel's main display is on the screen, in CSS pixels. */
    display: () =>
      page.evaluate(() => {
        const mesh = window.__scene.getObjectByName('display');
        const g = mesh.geometry;
        g.computeBoundingBox();
        const at = (corner) => {
          const v = corner.clone().applyMatrix4(mesh.matrixWorld).project(window.__camera);
          return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
        };
        const [left, bottom] = at(g.boundingBox.min);
        const [right, top] = at(g.boundingBox.max);
        return { left, right, top, bottom };
      }),
    /** The start of a row on the big board of a pad, in CSS pixels. */
    board: (row, pad = 0) =>
      page.evaluate(([row, pad]) => {
        const mesh = window.__scene.getObjectByName(`board ${pad}`);
        mesh.geometry.computeBoundingBox();
        const { min, max } = mesh.geometry.boundingBox;
        const v = window.__camera.position.clone().set(min.x + (max.x - min.x) * 0.2, max.y - ((row + 0.5) / 6) * (max.y - min.y), min.z);
        v.applyMatrix4(mesh.matrixWorld).project(window.__camera);
        return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
      }, [row, pad]),
    async clickDisplay() {
      const d = await self.display();
      await page.mouse.click((d.left + d.right) / 2, (d.top + d.bottom) / 2);
    },
    /** Puts it down from a few metres up, the short way to every later phase. */
    async land(x = 0, z = 0) {
      await self.put(x, 6, z);
      await page.keyboard.down('KeyQ');
      await self.phase('landed');
      await page.keyboard.up('KeyQ');
      await self.wait(300);
    },
  };
  return self;
}

// --- Start-up -------------------------------------------------------------
test('start: says whose site it is, tells the story, asks where to sit and who flies, and the keyboard is enough', async (p) => {
  ok((await p.page.locator('.boot h1').textContent()) === (await p.page.title()).split(/[·|,–-]/)[0].trim(), 'no name for whoever cannot see the one in the picture');
  await p.page.waitForSelector('.boot[data-ready=true]');
  ok(!(await p.page.locator('.skip-link').isVisible()), 'two links to the same page');
  await p.key('KeyR');
  await p.key('KeyW', 300);
  await p.key('KeyQ', 300);
  ok((await p.game()).phase === 'boot', 'a key did something behind the start screen');
  await p.wait(1600);
  await p.wordSeen();
  ok((await p.page.locator('.boot__turn > span').textContent()) === START.hour, `does not start at ${START.hour}`);
  const pose = () => p.page.evaluate(() => { const o = window.__scene.getObjectByName('outer'); o.updateWorldMatrix(true, false); return o.matrixWorld.elements.slice(); });
  const a = await pose();
  await p.wait(500);
  const b = await pose();
  ok(a.some((v, i) => Math.abs(v - b[i]) > 0.004), 'the aircraft hangs there like a picture of one');
  const ways = await p.page.locator('.boot__enter strong').allTextContents();
  ok(ways.join() === 'Fly,Portfolio', `the first two choices are ${ways}`);
  const paint = () => p.page.evaluate(() => window.__cockpit.state.getState().choice.paint);
  const before = await paint();
  await p.page.keyboard.press('ArrowRight');
  const hours = ['day', 'dusk', 'night'];
  await p.page.waitForSelector(`.boot__turn > span:text-is("${hours[(hours.indexOf(START.hour) + 1) % 3]}")`);
  await p.wait(1800);
  ok((await paint()) !== before, 'came back in the paint it left in');
  await p.wordSeen();
  ok(await p.page.evaluate(() => document.activeElement === document.querySelector('.boot__enter')), 'the first way does not have the focus');
  await p.page.keyboard.press('Enter');
  await p.page.waitForSelector(`text=${STORY.todo[0].what}`);
  ok((await p.page.locator('.boot__todo li').count()) === STORY.todo.length, 'not all of what there is to do');
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector('.boot__summary');
  await p.page.keyboard.press('Enter');
  await p.page.waitForSelector('.boot__todo');
  await p.page.keyboard.press('Enter');
  const seats = p.page.locator('.boot__seats button');
  await seats.nth(2).waitFor();
  const pictures = await p.page.evaluate(() => Promise.all([...document.querySelectorAll('.boot__seats img')].map((i) => i.decode().then(() => i.naturalWidth))));
  ok(pictures.length === 3 && pictures.every((w) => w > 300), `the pictures of the views are ${pictures} px wide`);
  ok((await seats.nth(VIEW_ORDER.indexOf(START.view)).getAttribute('aria-checked')) === 'true', `${START.view} is not what is chosen to begin with`);
  await seats.nth(2).focus();
  await p.page.keyboard.press('Enter');
  await p.page.locator('.page__on').focus();
  await p.page.keyboard.press('Enter');
  await p.page.waitForSelector('.boot__ways');
  ok((await p.page.locator('.boot__ways button').count()) === WAYS.length, 'does not ask who flies');
  await p.page.locator('.boot__ways button').first().focus();
  await p.page.keyboard.press('Enter');
  await p.phase('landed');
  ok(!(await p.byHand()) && (await p.game()).view === 'third', 'not the way in, or the view, that was chosen');
  await p.hears('ride');
  await p.explore('about');
  const f = await p.flight();
  ok(f.onGround && f.pos.x === 0 && f.pos.z === 0 && f.pos.y < 3, 'the aircraft is not at the place the page belongs to');
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector('text=Fly to Education');
});

test('start: the skills go by behind the aircraft, and a click on one opens them', async (p) => {
  await p.page.waitForSelector('.boot[data-ready=true]');
  await p.wait(2500);
  // At the left there is nothing in front of them.
  const [x, y] = await p.page.evaluate(() => [window.innerWidth * 0.12, window.innerHeight * 0.55]);
  await p.page.mouse.move(x, y);
  await p.wait(300);
  // They keep moving: what the pointer was over may have gone by when it is pressed.
  for (let i = 0; i < 25 && !(await p.page.url()).includes('/portfolio'); i++) {
    await p.page.mouse.move(x + (i % 2), y);
    if ((await p.page.evaluate(() => document.querySelector('.boot')?.style.cursor).catch(() => '')) === 'pointer') await p.page.mouse.click(x + (i % 2), y);
    await p.wait(250);
  }
  await p.page.waitForURL(/\/portfolio#skills$/, { timeout: 5000 });
  await p.page.waitForSelector('.plate');
  const top = await p.page.evaluate(() => document.querySelector(window.location.hash).getBoundingClientRect().top);
  ok(top > -50 && top < 400, `what was clicked is ${top} px down the page`);
});

test('loader: in front until all of it has been gone through once, and after it nothing stalls', async (p) => {
  const { page } = p;
  await page.waitForFunction(() => !document.querySelector('#loader') && !document.querySelector('#root').inert);
  const early = await page.evaluate(() => window.__early);
  ok(early?.inert && early.phases.includes('page') && early.phases.includes('flying'), `behind it: ${JSON.stringify(early)}`);
  ok(early.link === 'Read it as a plain page', 'no way out of the wait');
  ok((await p.game()).phase === 'boot', 'the rehearsal is still on');

  const calm = async (where, act, ms) => {
    await page.evaluate(() => { window.__gap = 0; });
    await act();
    await p.wait(ms);
    const gap = await page.evaluate(() => window.__gap);
    ok(gap < 100, `${gap.toFixed(0)} ms without a picture ${where}`);
  };
  await calm('on the first screen', () => {}, 1000);
  await calm('after FLY', () => page.locator('.boot__enter').first().click(), 500);
  await calm('after the story', () => page.locator('.page__on').click(), 500);
  await calm('after the view', () => page.locator('.page__on').click(), 500);
  await calm('on the way to the seat', () => page.locator('.boot__ways button').nth(1).click(), 1500);
  await calm('opening the first page', () => p.key('Space'), 800);
  await calm('closing it', () => p.key('Space'), 800);
  await calm('taking off', () => p.key('Space'), 1500);
  ok((await p.game()).phase === 'flying', 'not in the air');
}, {
  alone: true,
  init: () => {
    window.__gap = 0;
    let last = 0;
    const phases = [];
    requestAnimationFrame(function next(now) {
      if (last) window.__gap = Math.max(window.__gap, now - last);
      last = now;
      const loader = document.querySelector('#loader:not([data-done])');
      const phase = window.__game?.getState().phase;
      if (loader && phase && phase !== phases.at(-1)) {
        phases.push(phase);
        // What a pointer would find in the corner, with everything else behind the loader.
        const link = document.querySelector('.skip-link').getBoundingClientRect();
        window.__early = { phases, inert: document.querySelector('#root').inert, link: document.elementFromPoint(link.x + 5, link.y + 5)?.textContent };
      }
      requestAnimationFrame(next);
    });
  },
});

test('start: you fly means in the seat with the controls, and nothing in front of the city', async (p) => {
  await p.boot();
  ok((await p.byHand()) && (await p.game()).view === 'first', 'should be in the seat, with the controls');
  await p.hears('guided');
  ok((await p.page.locator('.hud__strip').count()) === 0, 'numbers nobody asked for');
  await p.explore('about');
  await p.key('Space');
  await p.phase('landed');
  await p.key('KeyE', 2500);
  await p.wait(700);
  const shown = await p.page.evaluate(() => [...document.querySelectorAll('.hud button:not(.tools *)')].filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true })).map((b) => b.textContent));
  ok(shown.join() === ASK.later, `in the air there is ${shown}`);
});

test('rotor: the blades stand while it stands, and go round while it flies', async (p) => {
  await p.boot();
  await p.page.evaluate(() => window.__cockpit.state.setState({ auto: false }));
  await p.page.waitForFunction(() => window.__flight.rotor === 0, null, { timeout: 12000, polling: 100 });
  await p.page.keyboard.down('KeyE');
  await p.page.waitForFunction(() => window.__flight.pos.y > 8, null, { timeout: 8000, polling: 50 });
  await p.page.keyboard.up('KeyE');
  ok((await p.flight()).rotor > 0.8, `up in the air at ${(await p.flight()).rotor.toFixed(2)} of its speed`);
  await p.page.keyboard.down('KeyQ');
  await p.page.waitForFunction(() => window.__flight.onGround, null, { timeout: 12000, polling: 50 });
  await p.page.keyboard.up('KeyQ');
  await p.page.waitForFunction(() => window.__flight.rotor === 0, null, { timeout: 12000, polling: 100 });
});

test('corner: the hour, the weather, the sound and the view by a click each, and the next helipad off a list', async (p) => {
  await p.boot();
  const set = () => p.page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.tool[data-now]')].map((e) => [e.textContent.trim().split(' ')[0], e.dataset.now])));
  const kept = () => p.page.evaluate(() => JSON.parse(localStorage.getItem('flight-settings')).state);
  const tool = (name) => p.page.locator('.tool', { hasText: name });
  const was = await set();
  for (const name of ['Sky', 'Weather', 'Sound']) {
    await tool(name).click();
    ok((await set())[name] !== was[name], `${name} changed nothing`);
    await p.wait(450);
    const { width } = await tool(name).locator('span').boundingBox();
    ok(width > 90, `${name} does not say its name: ${width} px`);
  }
  for (const _ of [1, 2]) await tool('Sky').click();
  ok((await set()).Sky === was.Sky, 'the hour does not come round again');
  const { time, weather, sound } = await kept();
  ok(time === was.Sky && weather !== was.Weather && sound === (was.Sound === 'off'), `kept ${time}, ${weather}, ${sound}`);
  // From the seat through the other two to the best one, and round again.
  const views = [];
  for (let i = 0; i < 4; i++) {
    await tool('View').click();
    views.push(await p.page.evaluate(() => `${window.__game.getState().chosen}/${document.querySelectorAll('.tool')[3].dataset.now}`));
    if (i === 1) ok((await p.game()).view === 'third', 'it says 3rd person and shows something else');
  }
  ok(views.join() === 'heli/2nd person,third/3rd person,null/best,first/1st person', `the views go ${views}`);
  // Along the row: the one under the mouse opens, the others move up, and none is skipped.
  const { x, y, width } = await tool('Next helipad').boundingBox();
  const under = [];
  for (let at = 10; at < 340; at += 5) {
    await p.page.mouse.move(x + width - at, y + 20);
    await p.page.evaluate(() => new Promise(requestAnimationFrame));
    under.push(await p.page.evaluate(() => [...document.querySelectorAll('.tool')].findIndex((e) => e.matches(':hover'))));
  }
  const run = under.filter((n, i) => n !== under[i - 1]).join('');
  ok('43210'.startsWith(run) && run.length > 2, `from right to left the mouse was on ${run}`);
  const list = p.page.locator('.tools__pads');
  await tool('Next helipad').click();
  await p.page.waitForSelector('.tools__pads[data-open=true]');
  await p.wait(700);
  ok((await list.locator('button').allTextContents()).map((t) => t.replace('you are here', '')).join() === NAMES.join(), 'not the four, in order');
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector('.tools__pads[data-open=false]', { state: 'attached' });
  await tool('Next helipad').click();
  await list.locator('button', { hasText: 'Projects' }).click();
  await p.phase('flying');
  ok((await p.game()).pad === 2 && (await list.getAttribute('data-open')) === 'false', 'not off to Projects');
  // The keys still fly it, and none of them works a button.
  await p.page.waitForFunction(() => window.__flight.pos.y > 6, null, { timeout: 8000, polling: 50 });
  await p.key('KeyW', 500);
  ok(await p.page.evaluate(() => document.activeElement === document.body), 'a button kept the keyboard');
});

test('landing: one button to explore the place, and with the pilot flying it opens by itself', async (p) => {
  await p.boot('ride');
  const offer = p.page.locator('.hud__prompt', { hasText: 'Press Space to explore this helipad' });
  await offer.click(); // It need not be waited for.
  await p.reading('about');
  await p.key('Space');
  await p.page.click('text=Fly to Education');
  await p.phase('flying');
  ok((await offer.count()) === 0, 'offered in the air');
  await p.phase('landed', 40000);
  await offer.waitFor({ timeout: 3000 });
  await p.page.waitForFunction(() => window.__game.getState().phase === 'page', null, { timeout: 5000 });
  ok((await p.game()).section === 'education', 'opened something else');
}, { slow: true });

test('landing: flown by hand it waits for the key', async (p) => {
  await p.boot();
  await p.page.waitForSelector('.hud__prompt >> text=to explore this helipad');
  await p.wait(9000);
  ok((await p.game()).phase === 'landed', 'opened by itself');
  await p.key('Space');
  await p.reading('about');
}, { slow: true });

test('free: nobody says where to, nothing steers, and there are no arrows', async (p) => {
  /** How much there is to be seen of the row of them. */
  const arrows = () => p.page.evaluate(() => window.__scene.getObjectByName('arrows').material.uniforms.at.value.reduce((sum, a) => sum + a.w, 0));
  await p.boot('free');
  await p.hears('free');
  await p.key('KeyE', 2500);
  await p.phase('flying');
  await p.put(60, 70, 180, { heading: 1 });
  await p.wait(4000);
  const f = await p.flight();
  near(Math.hypot(f.pos.x - 60, f.pos.z - 180), 0, 1.5, 'went somewhere by itself');
  near(f.heading, 1, 0.01, 'turned by itself');
  ok((await arrows()) < 0.05, 'arrows for whoever did not want any');
  ok(!(await p.page.locator('.places em').allTextContents()).some((t) => /\d/.test(t)), 'says how far it is to somewhere');
  await p.pick('You fly, arrows show the way');
  await p.wait(1200);
  ok((await arrows()) > 3, 'no arrows for whoever asked for them');
  // And past a pad without being held up over it.
  await p.pick('You fly, and explore');
  await p.put(-120, 24, 240, { heading: -Math.PI / 2, speed: 20 });
  await p.key('KeyW', 2500);
  ok((await p.flight()).pos.x < -170, `stopped at ${(await p.flight()).pos.x.toFixed(0)}, over the pad`);
});

// --- The portfolio --------------------------------------------------------
const PLACES = [0, 1, 2, 3].map((pad) => SECTIONS.find((s) => s.pad === pad));
test('bar: every place opens in flight, and closing it leaves you standing there', async (p) => {
  await p.start();
  await p.put(0, 90, -200, { speed: 30 });
  const all = SECTIONS.filter((s) => s.id !== 'skills');
  for (const { id, label, pad } of all) {
    await p.page.click(`.bar nav >> text=${label}`);
    await p.reading(id);
    ok((await p.page.locator('.page h1').getAttribute('aria-label')) === (id === 'contact' ? 'Contact' : NAMES[pad]), `${label} has the wrong heading`);
    ok((await p.page.locator('.bar [aria-current=page]').textContent()).toUpperCase() === label, `${label} is not marked in the bar`);
  }
  ok((await p.page.locator('.bar nav button').count()) === all.length, 'the bar is not all there is');
  await p.page.keyboard.press('Escape');
  await p.phase('landed');
  await p.wait(1400);
  const g = await p.game();
  // Where the last of them is kept, which is another place once the owner has added some.
  const { pad } = all.at(-1);
  ok(g.pad === pad && g.onPad && g.prompt === 'NEXT', `left at pad ${g.pad + 1} with ${g.prompt}`);
  const f = await p.flight();
  ok(f.onGround && f.pos.x === PADS[pad].x && f.pos.z === PADS[pad].z, `the aircraft is at ${f.pos.x}, ${f.pos.z}`);
  const off = await p.page.evaluate(() => {
    const c = window.__camera.position, f = window.__flight.pos;
    return Math.hypot(c.x - f.x, c.z - f.z);
  });
  ok(off < 4, `camera is ${off.toFixed(1)}m from the seat`);
});

test('board: pointing at a row puts it on the panel, a click opens it, a drag does not', async (p) => {
  await p.boot();
  await p.wait(400);
  const row = 5 - SECTIONS.filter((s) => s.pad === 0 && s.id.startsWith('my-')).length; // SKILLS, over what the owner has added
  const [x, y] = await p.board(row);
  await p.page.mouse.move(x - 2, y);
  await p.page.mouse.move(x, y);
  await p.wait(150);
  ok((await p.game()).section === 'skills', `the panel shows ${(await p.game()).section}`);
  await p.page.mouse.down();
  await p.page.mouse.move(x + 40, y, { steps: 4 });
  await p.page.mouse.move(x, y, { steps: 4 });
  await p.page.mouse.move(x + 30, y, { steps: 4 });
  await p.page.mouse.up();
  await p.wait(200);
  ok((await p.game()).phase === 'landed', 'looking round counted as a click');
  await p.page.mouse.dblclick(30, 200); // eyes front, on nothing in particular
  await p.wait(1200);
  await p.page.mouse.click(...(await p.board(row)));
  await p.reading('skills');
});

test('places: a name over the roofs flies there, can be flown by hand, and opens at once', async (p) => {
  await p.driven();
  await p.wait(400);
  const names = p.page.locator('.places button[data-on=true]');
  ok((await names.count()) >= 1, 'no names in sight from the first pad');
  await names.filter({ hasText: 'ACHIEVEMENTS' }).click();
  await p.phase('flying');
  await p.wait(3500);
  const up = await p.flight();
  ok(up.pos.y > 12 && up.pos.z > 1, `after four seconds it is at ${up.pos.y.toFixed(0)} m, ${up.pos.z.toFixed(0)} m on`);
  await p.pick('You fly, arrows show the way');
  await p.wait(200);
  ok(await p.byHand(), 'did not hand over');
  await p.key('KeyW', 500);
  await p.key('Space');
  await p.wait(200);
  ok(!(await p.byHand()), 'SPACE did not give it back');
  await p.key('Space');
  await p.reading('awards');
  await p.wait(200);
  ok((await p.flight()).pos.z === PADS[3].z, 'the aircraft is not where the page belongs');
});

test('manual: chosen at the start, and flown from pad to pad by key along the arrows', async (p) => {
  await p.boot();
  ok(await p.byHand(), 'chose to fly and was not let');
  await p.key('Space');
  await p.reading('about');
  await p.key('Space');
  await p.phase('landed');
  await p.page.waitForSelector('text=TAKE OFF FOR EDUCATION');
  await p.key('Space');
  await p.phase('flying');
  // Thinking better of it on the way up must not spoil the next one.
  await p.wait(400);
  await p.page.locator('.bar nav button', { hasText: 'ABOUT' }).click();
  await p.reading('about');
  await p.page.keyboard.press('Escape');
  await p.phase('landed');
  await p.page.waitForSelector('text=TAKE OFF FOR EDUCATION');
  await p.key('Space');
  await p.phase('flying');
  // By itself, for whoever asked to go.
  await p.page.waitForFunction(() => window.__flight.pos.y > 6, null, { timeout: 8000, polling: 50 });
  const g = await p.game();
  ok((await p.byHand()) && g.view === 'first' && g.pad === 1, `seen from ${g.view}, bound for pad ${g.pad + 1}`);
  await p.fly(1);
  await p.phase('landed');
  const after = await p.game();
  ok(after.pad === 1 && after.onPad && after.grade.score > 70, `came down at pad ${after.pad + 1} with ${after.grade?.score}`);
  await p.hears('score', after.grade);
  await p.page.waitForFunction(() => window.__game.getState().view === 'first');
  ok(await p.byHand(), 'was put back on the autopilot');
}, { slow: true });

test('manual: SPACE sets it down for whoever is over the pad, and any key takes it back', async (p) => {
  await p.boot();
  await p.key('KeyR');
  await p.phase('flying');
  await p.put(6, 30, -14);
  await p.page.waitForSelector('text=Set it down for me');
  await p.key('Space');
  await p.wait(700);
  await p.key('KeyW', 250);
  await p.page.waitForSelector('text=Set it down for me');
  await p.key('Space');
  await p.phase('landed', 15000);
  const g = await p.game();
  ok(g.onPad && g.grade === null && (await p.byHand()), 'should be down, unmarked, and still theirs to fly');
});

test('who flies: changed on the way, both ways, without a jump', async (p) => {
  await p.driven();
  await p.page.evaluate(() => window.__cockpit.state.setState((s) => ({ choice: { ...s.choice, destination: 'ACHIEVEMENTS' } })));
  await p.key('Space');
  await p.phase('flying');
  await p.wait(6500);
  for (const [name, byHand] of [['You fly, arrows show the way', true], ['The pilot flies', false], ['You fly, and explore', true]]) {
    const a = await p.flight();
    await p.pick(name);
    await p.wait(400);
    const b = await p.flight();
    ok((await p.byHand()) === byHand, `${name} did not take`);
    ok(Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y, b.pos.z - a.pos.z) < 60, `jumped on changing to ${name}`);
    ok((await p.game()).pad === 3, 'forgot where it was going');
  }
});

test('pads: the H is in the picture all the way down, from outside and from the nose', async (p) => {
  await p.boot();
  await p.key('KeyR');
  await p.phase('flying');
  for (const view of [null, 'heli']) {
    await p.page.evaluate((v) => window.__game.getState().choose(v), view);
    for (const [away, up] of [[70, 30], [40, 24], [20, 16], [4, 12]]) {
      await p.put(0, up, -away);
      await p.wait(200); // for it to be known how far that is
      await p.page.evaluate(() => window.__cockpit.state.setState({ hold: true }));
      await p.wait(3200);
      const [x, y] = await p.page.evaluate(() => {
        const v = window.__camera.position.clone().set(0, 1.51, 0).project(window.__camera);
        return [v.x, v.y];
      });
      // Not the last few metres from the nose: it is under the aircraft then.
      if (view === 'heli' && away < 20) continue;
      ok(Math.abs(x) < 0.5 && Math.abs(y) < 0.95, `from ${view ?? 'behind'}, ${away} m off, the H is at ${x.toFixed(2)}, ${y.toFixed(2)}`);
      await p.page.evaluate(() => window.__cockpit.state.setState({ hold: false }));
    }
  }
});

test('views: the seat to begin with, and all the way, and the camera chooses if it is let', async (p) => {
  await p.driven();
  await p.key('Space');
  await p.phase('flying');
  await p.wait(2500);
  ok((await p.game()).view === 'first', 'not in the seat');
  await p.pick('Let the camera choose');
  await p.page.waitForFunction(() => window.__game.getState().view !== 'first', null, { timeout: 4000 });
  await p.pick('2nd person');
  await p.wait(300);
  ok((await p.game()).view === 'heli', 'did not go to the nose');
});

test('page: from one part to the next, by button and by arrow', async (p) => {
  await p.boot();
  await p.page.click('.bar nav >> text=ABOUT');
  await p.reading('about');
  await p.page.click('.page >> text=SEE THE PROJECTS');
  await p.reading('projects');
  await p.page.locator('.departures button').nth(PROJECTS.length - 1).click();
  ok((await p.game()).item === PROJECTS.length - 1, 'the list does not choose');
  await p.wait(200);
  const shown = await p.page.locator('.case').last().boundingBox();
  ok(shown.y > 0 && shown.y < 400, `the project chosen is ${shown.y.toFixed(0)} px down`);
  ok((await p.page.locator('.departures [aria-current=true]').count()) === 1, 'the list does not say which');
  await p.page.locator('.page .tags button').last().click();
  await p.reading('skills');
  ok(await p.page.locator('.page >> text=Skills').first().isVisible(), 'no skills under ABOUT');
  await p.page.keyboard.press('ArrowRight');
  await p.reading('education');
  await p.page.keyboard.press('ArrowRight');
  await p.reading('projects');
  await p.page.click('.page__foot >> text=BACK TO EDUCATION');
  await p.reading('education');
  await p.page.click('.page__on');
  await p.phase('flying');
  ok((await p.game()).pad === 2, 'flying somewhere else');
});

test('page: opens from any view, beside the place it belongs to, and from a screen in the panel', async (p) => {
  await p.boot();
  await p.pick('3rd person');
  await p.page.click('.bar nav >> text=CONTACT');
  await p.reading('contact');
  ok((await p.game()).view === 'stand', 'not beside the place');
  await p.page.keyboard.press('Escape');
  await p.phase('landed');
  await p.page.waitForFunction(() => window.__game.getState().view === 'third', null, { timeout: 3000 });
  await p.pick('1st person');
  await p.wait(1200);
  await p.clickDisplay();
  await p.reading('contact');
});

test('page: the phone number is there for who looks for it, and nowhere else', async (p) => {
  await p.boot();
  await p.page.click('.bar nav >> text=CONTACT');
  await p.reading('contact');
  const number = p.page.locator('.phone a');
  ok(!(await number.isVisible()), 'on show before anybody asked');
  await p.page.focus('.phone summary');
  await p.page.keyboard.press('Space');
  await number.waitFor({ state: 'visible', timeout: 2000 });
  ok((await number.getAttribute('href')).startsWith('tel:+'), 'not a number to call');
  await p.reading('contact'); // and the space bar did not close the page
});

// --- Controls -------------------------------------------------------------
const CONTROLS = [
  [['KeyW', 'ArrowUp'], 'forward', (a, b) => b.speed > 3 && b.pos.z > a.pos.z],
  [['KeyS', 'ArrowDown'], 'back', (a, b) => b.speed < -0.5 && b.pos.z < a.pos.z],
  [['KeyD', 'ArrowRight'], 'right', (a, b) => b.heading < a.heading - 0.3],
  [['KeyA', 'ArrowLeft'], 'left', (a, b) => b.heading > a.heading + 0.3],
  [['KeyE', 'ShiftLeft'], 'up', (a, b) => b.pos.y > a.pos.y + 1],
  [['KeyQ', 'ControlLeft'], 'down', (a, b) => b.pos.y < a.pos.y - 1],
];
test('controls: every key and its alias moves the aircraft the right way', async (p) => {
  await p.start();
  for (const [keys, what, moved] of CONTROLS) {
    for (const key of keys) {
      await p.put(0, 60, 100);
      const a = await p.flight();
      await p.key(key, 1300);
      ok(moved(a, await p.flight()), `${key} should move ${what}`);
    }
  }
});

test('controls: letting go settles into a hover', async (p) => {
  await p.start();
  await p.put(0, 60, 60, { speed: 30, vs: 3, collective: 0.6 });
  await p.wait(9000);
  const f = await p.flight();
  near(f.speed, 0, 1, 'still moving');
  near(f.vs, 0, 0.1, 'still climbing');
});

test('controls: losing focus releases a held key', async (p) => {
  await p.start();
  await p.put(0, 60, 60);
  await p.page.keyboard.down('KeyE');
  await p.wait(300);
  await p.page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await p.wait(200);
  ok((await p.flight()).inThrottle === 0, 'key stuck after blur');
});

test('controls: abuse — every key at once, then the edges of the world', async (p) => {
  await p.start();
  const all = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyE', 'KeyQ'];
  for (const k of all) await p.page.keyboard.down(k);
  await p.wait(800);
  for (const k of all) await p.page.keyboard.up(k);
  for (const at of [[0, 5000, -500], [15000, 100, 0], [0, 50, 15000], [0, -40, -500]]) {
    await p.put(...at, { speed: 55 });
    await p.wait(500);
    const f = await p.flight();
    ok([f.pos.x, f.pos.y, f.pos.z, f.speed, f.heading].every(Number.isFinite), `not finite at ${at}`);
    ok(f.pos.y >= WATER_LEVEL, `under the ground at ${at}`);
  }
});

test('controls: a ten second freeze does not teleport the aircraft', async (p) => {
  await p.start();
  await p.put(0, 60, 0, { speed: 40 });
  const a = await p.flight();
  await p.page.evaluate(() => {
    const until = performance.now() + 3000;
    while (performance.now() < until);
  });
  await p.wait(100);
  ok((await p.flight()).pos.z - a.pos.z < 25, 'jumped after a freeze');
});

// --- Views ----------------------------------------------------------------
test('views: all three, dragging, and coming back to centre', async (p) => {
  await p.start();
  const yaw = () => p.page.evaluate(() => window.__camera.rotation.y);
  for (const [label, id] of [['3rd person', 'third'], ['2nd person', 'heli'], ['1st person', 'first']]) {
    await p.pick(label);
    ok((await p.game()).view === id, `view did not change to ${id}`);
  }
  await p.put(0, 60, 60);
  await p.wait(200);
  const rest = await yaw();
  // Straight ahead is half a turn, where the number goes from one end of its range to the other.
  const turned = async () => { const by = (await yaw()) - rest; return Math.atan2(Math.sin(by), Math.cos(by)); };
  await p.page.mouse.move(400, 300);
  await p.page.mouse.down();
  const tilt = () => p.page.evaluate(() => window.__cockpit.look.pitch);
  await p.page.mouse.move(700, 300, { steps: 6 });
  await p.wait(100);
  ok((await turned()) < -0.3, 'dragging right does not look right');
  await p.page.mouse.move(700, 400, { steps: 6 });
  ok((await tilt()) < -0.1, 'dragging down does not look down');
  await p.page.mouse.up();
  await p.wait(4500);
  near(await turned(), 0, 0.03, 'view did not recentre');
});

// --- Cockpit --------------------------------------------------------------
/** A click on one of these always leaves something different behind it. The rest may be asking for what is already so. */
const LASTING = ['flip', 'dial', 'pick', 'turn', 'type'];
const AIRCRAFT = JSON.parse(readFileSync('src/scene/aircraft.json', 'utf8'));
const PIECES = AIRCRAFT.controls;
const QUARTER = Math.ceil(PIECES.length / 4);
for (let from = 0; from < PIECES.length; from += QUARTER) {
  const pieces = PIECES.slice(from, from + QUARTER);
  test(`cockpit: ${pieces.length} controls from ${from + 1} are where the pointer finds them, and answer a click`, async (p) => {
    await p.boot();
    const { dx, dy, dz } = VIEWS.first;
    const down = await p.page.evaluate(() => -window.__cockpit.lens.pitch); // on the pad, at rest
    const settle = () =>
      p.page.evaluate(async (down) => {
        // Some of them ask for something that the next frame does.
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
        const game = window.__game.getState();
        // Back on the first pad, whatever the last one did.
        const f = window.__flight;
        Object.assign(f, { onGround: true, justTouched: false, heading: 0, prevHeading: 0, pitch: 0, prevPitch: 0, roll: 0, prevRoll: 0, speed: 0, latSpeed: 0, vs: 0 });
        for (const at of [f.pos, f.prevPos]) Object.assign(at, { x: 0, y: 1.51, z: 0 });
        game.land(0);
        game.choose('first');
        game.setOverhead(false);
        game.show('projects');
        window.__cockpit.state.setState({ hold: true, auto: true, page: 'index', group: 0, project: 0, career: 0 });
        // Seat and lens controls move the aim of everything after them.
        for (const k of ['seatHeight', 'seatReach', 'seatSide', 'fieldOfView']) window.__cockpit.switches[k].value = 0;
        window.__cockpit.state.setState((s) => ({ amount: { ...s.amount, seatHeight: 0, seatReach: 0, seatSide: 0, fieldOfView: 0 } }));
        // Back from the air, the head takes a second to come up to the board again.
        for (let i = 0; i < 300 && Math.abs(window.__cockpit.lens.pitch + down) > 0.0005; i++) await new Promise(requestAnimationFrame);
      }, down);
    await settle();
    const wrong = [];
    const look = (yaw, pitch, zoom) =>
      p.page.evaluate(
        ([yaw, pitch, zoom]) => {
          // Held there: left alone, the head drifts back to straight ahead.
          clearInterval(window.__held);
          window.__held = setInterval(() => {
            window.__cockpit.resetLook(); // Taking off turns it ahead again, which would pull at it in every frame.
            Object.assign(window.__cockpit.look, { yaw, pitch, zoom });
          }, 2);
          return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
        },
        [yaw, pitch, zoom],
      );
    const snapshot = () =>
      p.page.evaluate(() => {
        const { state, switches } = window.__cockpit;
        const { clock: _c, driven: _d, drifted: _r, flashed: _f, ...rest } = switches;
        const { phase, section, item } = window.__game.getState();
        return JSON.stringify([{ ...state.getState(), hover: null, worked: null, answer: '' }, rest, { ...localStorage }, phase, section, item]);
      });
    for (const { id, min, max } of pieces) {
      const { label, act } = COCKPIT[id];
      const middle = min.map((v, i) => (v + max[i]) / 2);
      const [x, y, z] = [middle[0] - SEAT.x - dx, middle[1] - SEAT.y - dy, middle[2] - SEAT.z - dz];
      const aim = Math.max(Math.atan2(y, Math.hypot(x, z)) + down, -1); // as far as a neck goes
      await look(Math.atan2(-x, -z), aim, aim < -0.99 ? 1 : 0.3);
      let at;
      // A bent lever's middle can be thin air; anywhere on it will do.
      let found = false;
      for (const [ox, oy] of [[0, 0], [0, 5], [0, -5], [-5, 0], [5, 0], [-9, -7], [9, -7], [-12, 0], [12, 0], [0, 0]]) {
        at = await p.place(middle); // Every time: a head that has far to go is still on its way.
        await p.page.mouse.move(at[0] + ox - 1, at[1] + oy);
        await p.page.mouse.move(at[0] + ox, at[1] + oy);
        found = (await p.page.evaluate(() => window.__cockpit.state.getState().hover)) === `c${id}`;
        await p.page.evaluate(() => new Promise(requestAnimationFrame)); // a busy machine may owe us one
        // Found, and still there a frame later: on a busy machine the head is not always where it was asked to be.
        const now = found && (await p.place(middle));
        if (now && Math.hypot(now[0] - at[0], now[1] - at[1]) < 1) break;
        found = false;
      }
      if (!found) {
        const over = await p.page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.tagName === 'CANVAS' ? 'nothing' : e?.className || e?.tagName; }, at);
        wrong.push(`${label} is not under the pointer at ${at.map(Math.round)}, with ${over} over it`);
      }
      if (!found || act.run === 'leave' || act.run === 'fullScreen') continue;
      const before = await snapshot();
      await p.page.mouse.down();
      await p.page.mouse.up();
      if (LASTING.some((k) => k in act) && (await snapshot()) === before) wrong.push(`${label} did nothing at ${at.map(Math.round)}, and is now at ${(await p.place(middle)).map(Math.round)}`);
      if (act.open && (act.item ?? 0) < (act.open === 'projects' ? PROJECTS.length : 99) && (await p.game()).phase !== 'page') wrong.push(`${label} opened nothing`);
      await settle();
      if (act.run === 'view' || act.run === 'centre') {
        await p.page.evaluate(() => clearInterval(window.__held));
        await p.wait(900); // for the head to come round
      }
    }
    ok(wrong.length === 0, wrong.join('; '));
  }, { slow: true, context: { reducedMotion: 'reduce' } }); // Pages open at once, and there are dozens.
}

const PANE = (n) => AIRCRAFT.screens[n].at;
test('cockpit: a click on an instrument leans in to it, and a second leans back', async (p) => {
  await p.boot();
  const zoom = () => p.page.evaluate(() => window.__cockpit.look.zoom);
  await p.page.mouse.click(...(await p.place(PANE(5))));
  await p.wait(900);
  ok((await zoom()) < 0.8, 'did not lean in');
  await p.page.mouse.click(...(await p.place(PANE(5))));
  await p.wait(900);
  near(await zoom(), 1, 0.05, 'did not lean back');
});

test('cockpit: the strip of lamps opens the section that is pointed at', async (p) => {
  await p.boot();
  const { at, w } = AIRCRAFT.screens[8];
  const n = 4;
  await p.page.mouse.click(...(await p.place([at[0] + ((n + 0.5) / SECTIONS.length - 0.5) * w, at[1], at[2]])));
  await p.reading(SECTIONS[n].id);
});

test('cockpit: a knob turns by dragging, both ways, and the head stays still', async (p) => {
  await p.boot();
  const knob = PIECES.find((c) => c.id === 91);
  const [x, y] = await p.place(knob.min.map((v, i) => (v + knob.max[i]) / 2));
  const yaw = () => p.page.evaluate(() => window.__cockpit.look.yaw);
  await p.page.mouse.move(x, y);
  await p.page.mouse.down();
  await p.page.mouse.move(x + 48, y, { steps: 8 });
  ok((await p.game()).section === SECTIONS[3].id, `48px turned it to ${(await p.game()).section}`);
  await p.page.mouse.move(x + 3, y, { steps: 6 });
  await p.page.mouse.up();
  ok((await p.game()).section === SECTIONS[1].id, `and back to ${(await p.game()).section}`);
  near(await yaw(), 0, 0.01, 'turning the knob turned the head');
  await p.wait(200);
  ok((await p.game()).phase === 'landed', 'letting go counted as a click');
});

test('levers: they follow the keys, fly by hand, and spring back', async (p) => {
  await p.start();
  await p.wait(900); // sitting back
  await p.put(0, 90, -200);
  const turn = () => p.page.evaluate(() => window.__scene.getObjectByName('levers').material.uniforms.leverTurn.value.map((t) => [t.x, t.z]));
  await p.page.keyboard.down('KeyW');
  await p.page.keyboard.down('KeyD');
  await p.wait(700);
  const keyed = await turn();
  ok(keyed[0][0] < -0.15 && keyed[0][1] < -0.15, `stick stands at ${keyed[0]}`);
  ok(Math.abs(keyed[4][0]) > 0.02 && keyed[4][0] * keyed[5][0] < 0, `pedals stand at ${keyed[4][0]}, ${keyed[5][0]}`);
  await p.page.keyboard.up('KeyW');
  await p.page.keyboard.up('KeyD');
  await p.wait(900);
  await p.put(0, 90, -200);

  // It is under the panel: whoever wants to take hold of it looks down first.
  await p.page.evaluate(() => { window.__held = setInterval(() => Object.assign(window.__cockpit.look, { yaw: 0, pitch: -0.6 }), 2); });
  await p.wait(400);
  const stick = AIRCRAFT.levers[0];
  const [x, y] = await p.place([(stick.min[0] + stick.max[0]) / 2, stick.max[1] - 0.05, stick.min[2] + 0.12], 'levers');
  ok(y < 720, `the stick is out of sight at ${y.toFixed(0)}`);
  await p.page.mouse.move(x - 1, y);
  await p.page.mouse.move(x, y);
  ok((await p.page.evaluate(() => window.__cockpit.state.getState().hover)) === 'l0', 'the stick is not under the pointer');
  await p.page.evaluate(() => clearInterval(window.__held));
  await p.page.mouse.down();
  await p.page.mouse.move(x, y - 120, { steps: 5 });
  await p.wait(1200);
  const f = await p.flight();
  ok(f.inPitch < -0.9 && f.speed > 3, `pushing the stick gave pitch ${f.inPitch}, ${f.speed.toFixed(1)} m/s`);
  await p.page.mouse.up();
  await p.wait(700);
  ok(Math.abs((await p.flight()).inPitch) < 0.01, 'still pushing after letting go');
  near((await turn())[0][0], 0, 0.02, 'the stick did not spring back');
  await p.key('Space');
  await p.wait(200);
  ok(!(await p.byHand()), 'SPACE did not give it back to the autopilot');
});

// --- Landing --------------------------------------------------------------
test('landing: soft on the pad, scored, logged and announced', async (p) => {
  await p.start();
  await p.put(0, 2.1, 0);
  await p.key('KeyQ', 180);
  await p.wait(1500);
  if ((await p.game()).phase !== 'landed') await p.key('KeyQ', 250);
  await p.phase('landed');
  const g = await p.game();
  ok(g.grade.onPad && g.grade.score >= 85, `soft landing scored ${g.grade.score}`);
  await p.hears('score', g.grade);
  const book = await p.page.evaluate(() => JSON.stringify(localStorage));
  ok(book.includes('flights'), 'landing was not saved');
});

test('landing: with Q held all the way, and off the pad, both score lower but never fail', async (p) => {
  await p.start();
  await p.put(0, 4, 0, { vs: -5, collective: -1 });
  await p.page.keyboard.down('KeyQ');
  await p.phase('landed');
  await p.page.keyboard.up('KeyQ');
  const hard = (await p.game()).grade;
  ok(hard.onPad && hard.score < 95 && hard.fpm < 300, `held all the way it came down at ${hard.fpm.toFixed(0)} and scored ${hard.score}`);
  await p.key('KeyR');
  await p.phase('flying');
  // The river is not somewhere to come down. A street is.
  await p.put(50, 6, -120);
  await p.key('KeyQ', 2500);
  ok(!(await p.flight()).onGround && (await p.flight()).pos.y > 0.5, 'came down in the river');
  await p.land(90, -48);
  const g = await p.game();
  ok(g.grade === null && !g.onPad && g.prompt === 'AUTOPILOT', `down in the street it says ${g.prompt}`);
  await p.page.click('text=Fly me to About');
  await p.phase('flying');
  await p.phase('landed');
  ok((await p.game()).onPad && !(await p.byHand()), 'was not flown back to the pad');
});

test('landing: by hand on another pad, it is that one that opens', async (p) => {
  await p.start();
  await p.land(-149, 240);
  const g = await p.game();
  ok(g.pad === 3 && g.section === 'awards' && g.prompt === 'READ', `on pad ${g.pad + 1}, showing ${g.section}`);
});

test('landing: lifting off again returns to flying', async (p) => {
  await p.start();
  await p.land();
  await p.page.keyboard.down('KeyE');
  await p.phase('flying');
  await p.wait(500);
  await p.page.keyboard.up('KeyE');
  const g = await p.game();
  ok(g.grade === null, 'old verdict still showing in the air');
});

test('practice: R starts a landing to fly by hand, from the air and from the pad', async (p) => {
  await p.start();
  await p.put(0, 60, 200);
  await p.key('KeyR');
  await p.wait(150);
  const f = await p.flight();
  ok(f.pos.z < -200 && f.pos.y > 40, `R put it at ${f.pos.z.toFixed(0)}`);
  await p.land();
  await p.key('KeyR');
  await p.phase('flying');
  ok((await p.game()).grade === null, 'grade survived a new start');
});

// --- Reading --------------------------------------------------------------
test('page: opens and closes by key, by display and by clicking away', async (p) => {
  await p.start();
  await p.land();
  await p.key('Space');
  await p.reading('about');
  await p.page.locator('.page__body').blur();
  await p.key('KeyR');
  await p.key('KeyE', 300);
  ok((await p.game()).phase === 'page' && (await p.flight()).onGround, 'flew off while reading');
  await p.key('Space');
  await p.phase('landed');
  await p.wait(1200);
  ok((await p.game()).prompt === 'NEXT', 'should offer the next place once read');
  await p.clickDisplay();
  await p.reading('about');
  await p.page.click('.page__head button');
  await p.phase('landed');
  await p.wait(1200);
  await p.key('KeyR');
  await p.phase('flying');
  await p.land();
  await p.wait(300);
  ok((await p.game()).prompt === 'READ', 'a new landing should offer the section again');
  await p.clickDisplay();
  await p.reading('about');
  await p.page.mouse.click(60, 400);
  await p.phase('landed');
});

test('page: leaves room for the place it belongs to, with the aircraft and the board in it', async (p) => {
  await p.boot();
  for (const [width, height] of [[1280, 720], [1920, 1000], [1000, 700]]) {
    await p.page.setViewportSize({ width, height });
    for (const [pad, { id }] of PLACES.entries()) {
      await p.page.evaluate((id) => window.__game.getState().open(id), id);
      await p.reading(id);
      await p.wait(1100); // for the picture to have moved over
      const page = await p.page.locator('.page').boundingBox();
      near(page.x, width * 0.38, 2, 'left edge of the page');
      near(page.x + page.width, width, 2, 'right edge of the page');
      const [bx, by] = await p.board(0, pad);
      ok(bx > 0 && bx < page.x && by > 52 && by < height, `the board of ${id} is at ${bx.toFixed(0)}, ${by.toFixed(0)} in ${width}x${height}`);
      const [hx, hy] = await p.page.evaluate(() => {
        const f = window.__flight.pos;
        const v = window.__camera.position.clone().set(f.x, f.y + 1.7, f.z).project(window.__camera);
        return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
      });
      ok(hx > 40 && hx < page.x - 40 && hy > height / 2 && hy < height - 40, `the aircraft is at ${hx.toFixed(0)}, ${hy.toFixed(0)} in ${width}x${height}`);
    }
  }
});

test('page: hammering Space never strands the camera', async (p) => {
  await p.boot();
  await p.page.evaluate(() => window.__game.getState().choose('first')); // or it may be watching from beside a pad
  for (let i = 0; i < 25; i++) {
    if (i % 3 === 0) await p.page.evaluate(() => window.__game.getState().open());
    await p.key('Space');
    await p.wait(70);
  }
  await p.wait(1300);
  if ((await p.game()).phase === 'page') await p.key('Space');
  await p.wait(1300);
  ok(['flying', 'landed'].includes((await p.game()).phase), `ended in ${(await p.game()).phase}`);
  const off = await p.page.evaluate(() => {
    const c = window.__camera.position, f = window.__flight.pos;
    return Math.hypot(c.x - f.x, c.z - f.z);
  });
  ok(off < 4, `camera is ${off.toFixed(1)}m from the seat`);
});

// --- The four places, and the sky over them -------------------------------
test('round: all four places by one button, flown and landed by itself, with no shader compiled after start', async (p) => {
  await p.page.waitForSelector('.boot[data-ready=true]');
  const budget = () => p.page.evaluate(() => {
    // Looked at first: counting draw calls draws to the canvas itself, which compiles some of its own.
    const ids = () => window.__gl.info.programs.map((x) => x.id);
    const late = window.__known ? ids().filter((id) => !window.__known.has(id)).length : 0;
    const counted = window.__budget();
    window.__known = new Set([...(window.__known ?? []), ...ids()]);
    return { ...counted, late };
  });
  await p.wait(2500);
  await budget();
  const check = async (where) => {
    const b = await budget();
    ok(b.late === 0, `${b.late} shaders compiled ${where}`);
    ok(b.drawCalls <= 100 && b.triangles <= 150000, `over budget ${where}: ${b.drawCalls} calls, ${b.triangles} triangles`);
  };
  await p.wait(1500);
  await check('behind the start screen');
  await p.boot('ride');
  await p.page.evaluate(() => window.__game.getState().choose(null)); // The camera chooses, which goes through all of them
  for (let pad = 0; pad < 4; pad++) {
    await p.explore(PLACES[pad].id);
    await p.wait(1100);
    const g = await p.game();
    ok(g.pad === pad && g.onPad, `reading on pad ${g.pad + 1}, expected ${pad + 1}`);
    ok(g.grade === null, 'marked a landing nobody flew');
    await check(`reading at pad ${pad + 1}`);
    await p.page.click('.page__on');
    if (pad === 3) {
      // How to get in touch is kept here as well.
      await p.reading('contact');
      await p.page.click('.page__on');
      break;
    }
    await p.phase('flying');
    for (const view of ['stand', 'third', 'first', 'stand']) {
      await p.page.waitForFunction((v) => window.__game.getState().view === v, view, { polling: 50 });
      await p.wait(1500);
      await check(`on the way to pad ${pad + 2}, seen from ${view}`);
    }
    await p.phase('landed');
  }
  // The last of them is the way out, to the city.
  await p.phase('landed');
  await p.wait(300);
  ok((await p.game()).view === 'stand' && (await p.game()).prompt === 'NEXT', 'should be beside the last pad, with somewhere to go');
}, { slow: true });

const light = (p) => p.page.evaluate(() => { const f = window.__scene.fog; return { far: f.far, bright: f.color.r + f.color.g + f.color.b }; });
test('sky: day, dusk and night, clear, haze and rain, and it is still so after a reload', async (p) => {
  await p.boot();
  const seen = {};
  for (const name of ['night', 'dusk', 'day', 'haze', 'rain', 'clear']) {
    await p.pick(name);
    await p.wait(3200);
    seen[name] = await light(p);
  }
  ok(seen.night.bright < seen.dusk.bright && seen.dusk.bright * 3 < seen.day.bright, `night ${seen.night.bright}, dusk ${seen.dusk.bright}, day ${seen.day.bright}`);
  ok(seen.haze.far < 1000 && seen.rain.far < 3000 && seen.clear.far > 5000, `can see ${seen.haze.far}, ${seen.rain.far}, ${seen.clear.far}`);
  await p.pick('dusk');
  await p.page.reload();
  await p.boot();
  await p.menu();
  ok((await p.page.locator('.choice--sky button[aria-pressed=true]').first().textContent()) === 'dusk', 'forgot that it was dusk');
});

const HERE = { latitude: 48.85661, longitude: 2.35222 };
test('sky: LIVE is the weather outside, asked for with no more than a rough place', async (p) => {
  const asked = [];
  const now = 1_800_000_000;
  await p.page.route('https://api.open-meteo.com/**', (route) => {
    asked.push(route.request());
    return route.fulfill({ json: { current: { time: now, weather_code: 61, cloud_cover: 100 }, daily: { sunrise: [now + 20_000], sunset: [now + 50_000] } } });
  });
  await p.boot();
  ok(asked.length === 0, 'asked before anybody wanted it');
  await p.pick('live');
  await p.page.waitForSelector(`text=/SKY: NIGHT, RAIN, AS IT IS ${SKY_AT ? `OVER ${SKY_AT.name}` : 'OUTSIDE'}/i`);
  const { latitude, longitude } = SKY_AT ?? HERE;
  ok(asked.length === 1, `asked ${asked.length} times`);
  const url = new URL(asked[0].url());
  ok(url.searchParams.get('latitude') === latitude.toFixed(1) && url.searchParams.get('longitude') === longitude.toFixed(1), `sent ${url.search}`);
  ok(!asked[0].headers().referer, 'said where it came from');
  await p.pick('day');
  await p.menu();
  ok((await p.page.locator('.menu .choice--sky > button').getAttribute('aria-pressed')) === 'false', 'still live after picking one by hand');
}, { context: { geolocation: HERE, permissions: ['geolocation'] } });

test('sky: LIVE without a place or a network still goes by the clock', async (p) => {
  await p.boot();
  await p.pick('live');
  await p.page.waitForSelector('text=BY YOUR CLOCK');
}, { block: 'https://api.open-meteo.com/**', context: { geolocation: HERE, permissions: ['geolocation'] }, errors: true });

// --- Settings -------------------------------------------------------------
test('menu: holds the aircraft, and resumes without a jump', async (p) => {
  await p.start();
  await p.wait(1500); // for the head to sit back
  await p.put(0, 60, 0, { speed: 40 });
  await p.menu();
  await p.wait(200);
  const cam = () => p.page.evaluate(() => window.__camera.position.z);
  const a = await p.flight();
  const seen = await cam();
  await p.key('KeyW', 500);
  near((await p.flight()).pos.z, a.pos.z, 0.001, 'flew while the panel was open');
  near(await cam(), seen, 0.001, 'camera moved while held');
  await p.page.keyboard.press('Escape');
  await p.wait(250);
  const moved = (await p.flight()).pos.z - a.pos.z;
  ok(moved > 1 && moved < 25, `moved ${moved.toFixed(1)}m on resuming`);
});

test('menu: what is set applies, and survives a reload', async (p) => {
  await p.start();
  ok((await p.page.locator('.hud__strip').count()) === 0, 'the numbers are on without being asked for');
  await p.menu();
  const width = () => p.page.evaluate(() => document.querySelector('canvas').width);
  await p.page.click('.menu >> text=/^high$/i');
  await p.wait(400);
  const high = await width();
  await p.page.click('.menu >> text=/^low$/i');
  await p.wait(400);
  ok((await width()) < high, 'LOW is not a lower resolution');
  await p.page.click('.menu >> text=Flight numbers');
  await p.menu();
  await p.page.waitForSelector('.hud__strip');
  await p.page.reload();
  await p.start();
  await p.page.waitForSelector('.hud__strip');
  ok((await width()) < high, 'the picture setting was forgotten');
});

test('menu: starts at its hour without numbers, also for whoever was here before it did', async (p) => {
  await p.boot();
  const set = await p.page.evaluate(() => JSON.parse(localStorage.getItem('flight-settings')).state);
  ok(set.time === START.hour && set.hud === false && set.sound === false, `it is ${set.time}, with numbers ${set.hud} and sound ${set.sound}`);
}, {
  before: async (page) => {
    await page.evaluate(() => localStorage.setItem('flight-settings', JSON.stringify({ state: { time: 'dusk', hud: true, sound: false }, version: 0 })));
    await page.reload();
  },
});

// --- Finding out what is what ---------------------------------------------
test('discover: asked in the seat every time, shown round one thing at a time, and working it goes on to the next', async (p) => {
  await p.page.locator('.boot__enter').first().click();
  for (let i = 0; i < 2; i++) await p.page.locator('.page__on').click();
  await p.page.locator('.boot__ways button').nth(1).click();
  await p.page.waitForSelector(`text=${ASK.yes}`);
  await p.page.click(`text=${ASK.yes}`);
  for (const [i, { id, says }] of TOUR.entries()) {
    await p.page.waitForSelector(`text=${says}`);
    await p.wait(1300); // for the head to get there
    if (id === LOWER_PANEL) {
      ok((await p.page.evaluate(() => window.__cockpit.look.pitch)) < -0.4, 'does not look at the lower panel');
      await p.page.locator('.tour button').last().click();
      continue;
    }
    await p.page.waitForSelector('.mark[data-on=true]', { state: 'attached' });
    const { mark, card, over } = await p.page.evaluate(() => {
      const { x, y } = document.querySelector('.mark').getBoundingClientRect();
      const { top } = document.querySelector('.tour').getBoundingClientRect();
      return { mark: [x, y], card: top, over: document.elementFromPoint(x, y)?.tagName };
    });
    ok(over === 'CANVAS' && mark[0] > 200 && mark[0] < 1080 && mark[1] > 90 && mark[1] < card - 10, `control ${id} is ringed at ${mark.map(Math.round)}, and the card starts at ${card.toFixed(0)}`);
    if (i > 1) {
      await p.page.locator('.tour button').last().click();
      continue;
    }
    // The first two by doing what it says.
    await p.page.mouse.move(mark[0] - 1, mark[1]);
    await p.page.mouse.move(...mark);
    await p.page.mouse.down();
    await p.page.mouse.up();
  }
  await p.page.waitForFunction(() => window.__cockpit.state.getState().tour === null);
  ok((await p.page.locator('.tour').count()) === 0, 'the card stayed');
  await p.page.reload();
  await p.page.waitForSelector('.boot[data-ready=true]');
  await p.page.locator('.boot__enter').first().click();
  for (let i = 0; i < 2; i++) await p.page.locator('.page__on').click();
  await p.page.locator('.boot__ways button').nth(1).click();
  await p.page.waitForSelector(`text=${ASK.no}`);
});

test('discover: flying is an answer too, and in the air everything waits to be explained', async (p) => {
  await p.boot();
  const tour = () => p.page.evaluate(() => window.__cockpit.state.getState().tour);
  await p.page.click(`text=${ASK.later}`);
  ok((await tour()) === 0, 'explains nothing');
  await p.key('KeyE', 2500);
  ok((await tour()) === null && (await p.game()).phase === 'flying', 'goes on talking to whoever has taken off');
  await p.key('KeyW', 1500);
  await p.page.click(`text=${ASK.later}`);
  await p.wait(300);
  const a = await p.flight();
  await p.wait(1200);
  const b = await p.flight();
  near(Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y, a.pos.z - b.pos.z), 0, 0.01, 'went on without them');
  await p.page.keyboard.press('Escape');
  ok((await tour()) === null, 'Escape does not end it');
  await p.page.click(`text=${ASK.later}`);
  await p.key('KeyW', 600);
  ok((await tour()) === null, 'does not let go of the stick');
});

test('discover: with the pilot flying, the first page waits for the answer', async (p) => {
  await p.page.locator('.boot__enter').first().click();
  for (let i = 0; i < 2; i++) await p.page.locator('.page__on').click();
  await p.page.locator('.boot__ways button').first().click();
  await p.page.waitForSelector(`text=${ASK.no}`);
  await p.wait(9000);
  ok((await p.game()).phase === 'landed', 'opened behind the question');
  await p.page.click(`text=${ASK.no}`);
  await p.reading('about', 10000);
}, { slow: true });

test('cockpit: a click on the lower panel comes close to it, and one beside it or taking off goes back', async (p) => {
  await p.boot();
  const down = () => p.page.evaluate(() => window.__cockpit.look.pitch < -0.4);
  const LOWER = [0.02, 1.62, -2.72];
  // On the pad at rest from the first picture on: the head does not drift after the start.
  const first = await p.page.evaluate(() => window.__cockpit.lens.pitch);
  await p.wait(700);
  near(await p.page.evaluate(() => window.__cockpit.lens.pitch), first, 0.0005, 'the view drifts after the start');
  const before = await p.page.evaluate(() => JSON.stringify(window.__cockpit.state.getState().amount));
  await p.page.mouse.click(...(await p.place(LOWER)));
  await p.wait(1100);
  ok(await down(), 'did not come close');
  // All of it is in the picture: its four corners, in what the bar leaves of the window.
  for (const at of [[-0.15, 1.64, -2.77], [0.14, 1.64, -2.77], [-0.15, 1.56, -2.18], [0.04, 1.56, -2.18]]) {
    const [x, y] = await p.place(at);
    ok(x > 20 && x < 1260 && y > 40 && y < 715, `a corner of it is at ${Math.round(x)}, ${Math.round(y)}`);
  }
  await p.page.mouse.click(1240, 300);
  await p.wait(1100);
  ok(!(await down()), 'does not go back');
  ok((await p.page.evaluate(() => JSON.stringify(window.__cockpit.state.getState().amount))) === before, 'something was worked from afar');
  await p.page.mouse.click(...(await p.place(LOWER)));
  await p.wait(1100);
  await p.key('KeyE', 1500);
  ok(!(await down()) && (await p.game()).phase === 'flying', 'takes off looking at the floor');
});

test('discover: a tip says what a control is for, the count goes up once, and the menu finds any of them', async (p) => {
  await p.boot();
  const knob = PIECES.find((c) => c.id === 91);
  const [x, y] = await p.place(knob.min.map((v, i) => (v + knob.max[i]) / 2));
  await p.page.mouse.move(x - 1, y);
  await p.page.mouse.move(x, y);
  await p.page.waitForSelector('text=Takes the main screen through the seven parts');
  await p.page.mouse.down();
  await p.page.mouse.up();
  await p.page.waitForSelector('text=1 of 196 tried');
  await p.page.mouse.down();
  await p.page.mouse.up();
  await p.menu();
  await p.page.click('.menu >> text=The cockpit');
  ok((await p.page.locator('.menu summary', { hasText: 'The cockpit' }).textContent()).includes('1 of 196'), 'counted the same one twice');
  ok((await p.page.locator('.found button').count()) === PIECES.length, 'the list is not all of them');
  await p.page.locator('.found button', { hasText: /^film in/i }).click();
  await p.page.waitForSelector('.mark[data-on=true]', { state: 'attached' });
  ok((await p.page.locator('.menu').count()) === 0, 'the menu is in front of it');
});

// --- Things going wrong ---------------------------------------------------
test('storage: blocked entirely', async (p) => {
  await p.start();
  await p.land();
}, {
  init: () =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    }),
});

for (const [name, junk] of [['not JSON', '{{{'], ['wrong shape', '{"state":{"flights":"x","best":7,"read":null,"quality":9,"hud":"no"},"version":0}'], ['null', 'null']]) {
  test(`storage: corrupt (${name})`, async (p) => {
    await p.start();
    await p.land();
    await p.menu();
    await p.page.waitForSelector('.menu summary:has-text("Your landings 1")');
  }, {
    // Written over whatever keys the stores really use, once, before the reload.
    before: async (page) => {
      await pilot(page).boot();
      await page.click('.bar__menu');
      await page.click('.menu >> text=Subtitles');
      const keys = await page.evaluate((junk) => {
        const found = Object.keys(localStorage);
        for (const k of new Set([...found, ...found.map((k) => k.replace('settings', 'logbook'))])) localStorage.setItem(k, junk);
        return found;
      }, junk);
      ok(keys.length > 0, 'nothing was stored to corrupt');
      await page.reload();
    },
  });
}

test('network: a simulator that will not load leads to the portfolio, not a hang', async (p) => {
  await p.page.waitForSelector('text=Open the portfolio instead', { timeout: 15000 });
}, { block: '**/App-*.js', errors: true });

test('network: missing sounds do not stop the flight', async (p) => {
  await p.start();
  await p.land();
}, { block: '**/audio/**', errors: true });

test('no WebGL: leads to the portfolio', async (p) => {
  await p.page.waitForSelector('text=Open the portfolio instead');
  await p.page.click('text=Open the portfolio instead');
  await p.page.waitForSelector('.plate');
}, { args: ['--disable-gpu', '--disable-3d-apis'], errors: true });

test('window: resizing in flight, tiny and huge', async (p) => {
  await p.start();
  for (const [width, height] of [[320, 480], [2560, 1300], [900, 300], [1280, 720]]) {
    await p.page.setViewportSize({ width, height });
    await p.wait(350);
    const c = await p.page.evaluate(() => {
      const c = document.querySelector('canvas');
      return [c.clientWidth, c.clientHeight, c.width * c.height, window.__camera.aspect];
    });
    ok(c[0] === width && c[1] === height, `canvas is ${c[0]}x${c[1]} in a ${width}x${height} window`);
    ok(c[2] <= 3.21e6, `${(c[2] / 1e6).toFixed(1)} megapixels`);
    near(c[3], width / height, 0.01, 'stretched');
  }
});

test('reduced motion: a page opens with the picture already where it belongs, and the letters already up', async (p) => {
  await p.start();
  await p.land();
  await p.key('Space');
  await p.phase('page');
  await p.wait(120);
  const seen = () => p.page.evaluate(() => [window.__camera.projectionMatrix.elements[8], window.__camera.position.y, document.querySelector('.page h1 g:last-of-type path').getBoundingClientRect().top, document.querySelector('.page h1').getAttribute('aria-label')].join());
  const a = await seen();
  ok(a.startsWith('0.62') && a.endsWith('About'), `it is at ${a}`);
  await p.wait(900);
  ok((await seen()) === a, 'still moving');
}, { context: { reducedMotion: 'reduce' } });

// --- Phone and page -------------------------------------------------------
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
test('phone: flies itself, reads, and goes on by touch alone', async (p) => {
  await p.wait(1600);
  await p.wordSeen();
  await p.page.locator('.boot__enter').first().tap();
  await p.page.waitForSelector('.boot__todo');
  await p.page.locator('.page__on').tap();
  await p.page.locator('.boot__seats button').nth(1).tap();
  await p.page.locator('.page__on', { hasText: 'Start' }).tap(); // It does not ask who flies, with nothing to fly with.
  await p.phase('landed');
  ok((await p.game()).view === 'heli', 'forgot which view it was asked for');
  await p.page.locator('.hud__prompt').tap();
  await p.reading('about');
  await p.wait(700); // for it to have slid in
  const box = await p.page.locator('.page').boundingBox();
  ok(box.x >= 0 && box.x + box.width <= 391 && box.height > 600, `page does not fill the screen: ${JSON.stringify(box)}`);
  await p.page.locator('.bar nav button', { hasText: 'CONTACT' }).tap();
  await p.reading('contact');
  await p.page.locator('.page__head button').tap();
  await p.phase('landed');
  await p.wait(1200);
  await p.page.locator('.hud__prompt').tap();
  await p.phase('flying');
  await p.explore('education');
  ok((await p.flight()).pos.y > 30, 'was not taken to the roof');
}, { context: PHONE });

for (const [name, context] of [['desktop', {}], ['phone', PHONE]]) {
  test(`skip page: ${name}`, async (p) => {
    const { page } = p;
    await page.waitForSelector('.plate');
    const facts = await page.evaluate(() => ({
      canvas: !!document.querySelector('canvas'),
      h1: document.querySelectorAll('h1').length,
      wide: document.documentElement.scrollWidth > window.innerWidth,
      tall: document.documentElement.scrollHeight > window.innerHeight,
      js: performance.getEntriesByType('resource').filter((e) => /App-|three/.test(e.name)).length,
      lang: document.documentElement.lang,
    }));
    ok(!facts.canvas && facts.js === 0, 'the skip page loaded the simulator');
    ok(facts.h1 === 1 && facts.lang === 'en', 'document structure');
    ok(!facts.wide && facts.tall, 'should scroll down and never sideways');
    const order = await page.evaluate(() => [...document.querySelectorAll('.leg')].map((e) => e.id).join());
    ok(order === ['about', 'education', 'experience', 'projects', 'awards', 'skills', ...OWN.map((s) => s.id)].join(), order);
    await page.click('text=Fly it instead');
    await page.click('.boot a[href="/portfolio"]');
    await page.waitForSelector('.plate');
  }, { path: '/portfolio', context });
}

// --- Runner ---------------------------------------------------------------
if (!CHROME) throw new Error('Chrome not found. Set CHROME to its path.');
process.env.NODE_ENV = 'development';
await build({ mode: 'development', logLevel: 'error', build: { outDir: OUT, emptyOutDir: true } });
const server = await preview({ mode: 'development', logLevel: 'error', build: { outDir: OUT }, preview: { port: 0 } });
const base = server.resolvedUrls.local[0].replace(/\/$/, '');

/** Parts of names, with commas between them. */
const filter = (process.argv[2] ?? '').split(',');
const queue = cases.filter((c) => filter.some((part) => c.name.includes(part))).sort((a, b) => !!b.options.slow - !!a.options.slow);
let failed = 0;

async function runCase({ name, run, options }) {
  const started = Date.now();
  const browser = await chromium.launch({ executablePath: CHROME, args: options.args ? ['--headless=new', ...options.args] : GPU });
  let problem = null;
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options.context });
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
    page.on('crash', () => errors.push('page crashed'));
    page.on('popup', (other) => other.close()); // the CV, which one of the keys opens
    if (options.init) await page.addInitScript(options.init);
    if (options.block) await page.route(options.block, (r) => r.abort());
    await page.goto(`${base}${options.path ?? '/'}`);
    // The simulator is a separate chunk; its handles appear once that has mounted.
    if (!options.path && !options.args && !options.block?.includes('App-')) {
      await page.waitForFunction(() => window.__game, null, { timeout: 15000 });
    }
    if (options.before) await options.before(page);
    await run(pilot(page));
    if (!options.errors) ok(errors.length === 0, `console errors: ${errors.join(' | ')}`);
  } catch (e) {
    problem = e.message.split('\n')[0];
    failed++;
  }
  await browser.close();
  console.log(`${problem ? 'FAIL' : 'ok  '} ${name} (${((Date.now() - started) / 1000).toFixed(0)}s)${problem ? `\n       ${problem}` : ''}`);
}

// What times its pictures goes first and by itself: with two others on the same GPU it would be timing them.
for (const c of queue.filter((c) => c.options.alone)) await runCase(queue.splice(queue.indexOf(c), 1)[0]);
await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) await runCase(c);
  }),
);
await server.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
