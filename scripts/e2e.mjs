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
import { CONTROLS as COCKPIT } from '../src/content/cockpit.ts';
import { PROJECTS, SECTIONS, SKY_AT } from '../src/content/portfolio.ts';
import { headBack, SEAT, VIEWS } from '../src/scene/views.ts';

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
        return { phase: s.phase, pad: s.pad, caught: s.caught, rings: s.rings, chosen: s.chosen, prompt: s.prompt, grade: s.lastGrade, radio: s.radio, onPad: s.onPad, view: s.view, section: s.section, item: s.item, caption: s.caption, tier: s.autoTier };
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
    /** Through the start screen and into the seat, standing on the first pad with the controls in hand. */
    async boot() {
      await page.locator('.boot__enter').first().click();
      await page.locator('.boot__enter', { hasText: 'FLY YOURSELF' }).click();
      await self.phase('landed');
      await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 5000 });
    },
    /** Both start screens, for whoever is flown. */
    async enter() {
      await page.locator('.boot__enter').first().click();
      await page.locator('.boot__enter', { hasText: /automated|start/i }).click();
    },
    /** The other way in, which starts on the first page, and then that closed: on the pad, seen from beside it. */
    async driven() {
      await self.enter();
      await self.reading('about');
      await page.keyboard.press('Escape');
      await self.phase('landed');
      await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 5000 });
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
    /** One of the choices under SKY or CAMERA. */
    async pick(menu, name) {
      await page.locator(`.views__open[popovertarget=${menu}]`).click();
      await page.locator(`#${menu} button`, { hasText: new RegExp(`^${name}$`, 'i') }).click();
      await page.keyboard.press('Escape');
    },
    /** The same, and then in the air with the controls in hand, seen from the seat. */
    async start() {
      await self.boot();
      await page.evaluate(() => window.__game.getState().choose('first'));
      await self.key('KeyR');
      await self.phase('flying');
      await page.waitForFunction(() => !window.__cockpit.state.getState().auto, null, { timeout: 5000 });
    },
    /** Does what the instructor on the screen says, key by key, until it is down. */
    async obey(seconds = 45) {
      const codes = { W: 'KeyW', A: 'KeyA', S: 'KeyS', D: 'KeyD', E: 'KeyE', Q: 'KeyQ' };
      let down = null;
      for (const end = Date.now() + seconds * 1000; Date.now() < end; await page.waitForTimeout(120)) {
        const next = await page.evaluate(() => (window.__game.getState().phase === 'flying' ? document.querySelector('.hud__coach kbd').textContent : null));
        if (next !== down) {
          if (down) await page.keyboard.up(codes[down]);
          if (next) await page.keyboard.down(codes[next]);
          down = next;
        }
        if (!next) return;
      }
      if (down) await page.keyboard.up(codes[down]);
      throw new Error(`still in the air after ${seconds}s of doing as told`);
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
test('start: says whose site it is over the live city, then asks who flies and under which sky, and the keyboard is enough', async (p) => {
  ok((await p.page.locator('.boot h1').textContent()) === (await p.page.title()).split(/[·|,–-]/)[0].trim(), 'no name for whoever cannot see the one on the bridge');
  await p.page.waitForSelector('.boot[data-ready=true]');
  ok(!(await p.page.locator('.skip-link').isVisible()), 'two links to the same page');
  await p.key('KeyR');
  await p.key('KeyW', 300);
  await p.key('KeyQ', 300);
  ok((await p.game()).phase === 'boot', 'a key did something behind the start screen');
  await p.wait(1600);
  const name = await p.wordSeen();
  const pose = () => p.page.evaluate(() => { const o = window.__scene.getObjectByName('outer'); o.updateWorldMatrix(true, false); return o.matrixWorld.elements.slice(); });
  const a = await pose();
  await p.wait(500);
  const b = await pose();
  ok(a.some((v, i) => Math.abs(v - b[i]) > 0.004), 'the aircraft hangs there like a picture of one');
  const ways = await p.page.locator('.boot__enter strong').allTextContents();
  ok(ways.join() === 'Fly,Portfolio', `the first two choices are ${ways}`);
  ok(await p.page.evaluate(() => document.activeElement === document.querySelector('.boot__enter')), 'the first way does not have the focus');
  await p.page.keyboard.press('Enter');
  await p.page.waitForSelector('.boot__sky');
  ok((await p.page.locator('.boot__enter strong').allTextContents()).join() === 'Fly yourself,Automated', 'does not ask who flies');
  ok(!(await p.page.locator('.boot__summary').isVisible()), 'more on the second screen than its choices');
  await p.wait(1700);
  const hour = await p.wordSeen();
  ok(hour !== name, 'the word does not say which hour it is about');
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector('.boot__summary');
  await p.page.keyboard.press('Enter');
  const paint = () => p.page.evaluate(() => window.__cockpit.state.getState().choice.paint);
  const before = await paint();
  await p.page.keyboard.press('ArrowRight');
  await p.page.waitForSelector('.boot__turn > span:text-is("night")');
  await p.wait(1800);
  ok((await paint()) !== before, 'came back in the paint it left in');
  ok((await p.wordSeen()) !== hour, 'the word is still that of the hour before');
  await p.page.locator('.boot__enter', { hasText: 'AUTOMATED' }).focus();
  await p.page.keyboard.press('Enter');
  await p.reading('about');
  ok(!(await p.byHand()), 'should be the autopilot that has it');
  const f = await p.flight();
  ok(f.onGround && f.pos.x === 0 && f.pos.z === 0 && f.pos.y < 3, 'the aircraft is not at the place the page belongs to');
  await p.page.keyboard.press('Escape');
  await p.page.waitForSelector('text=FLY TO PROJECTS');
});

test('start: the projects go by behind the aircraft, and a click on one opens it', async (p) => {
  await p.page.waitForSelector('.boot[data-ready=true]');
  await p.wait(2500);
  // At the left there is nothing in front of them.
  const [x, y] = await p.page.evaluate(() => [window.innerWidth * 0.12, window.innerHeight * 0.55]);
  await p.page.mouse.move(x, y);
  await p.wait(300);
  for (let i = 0; i < 20 && (await p.page.evaluate(() => document.querySelector('.boot').style.cursor)) !== 'pointer'; i++) {
    await p.page.mouse.move(x + (i % 2), y);
    await p.wait(200);
  }
  await p.page.mouse.click(x, y);
  await p.page.waitForURL(/\/portfolio#project-\d$/, { timeout: 5000 });
  await p.page.waitForSelector('.plate');
  const top = await p.page.evaluate(() => document.querySelector(window.location.hash).getBoundingClientRect().top);
  ok(top > -50 && top < 400, `the project is ${top} px down the page`);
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
  await calm('after FLY YOURSELF', () => page.locator('.boot__enter').first().click(), 1500);
  await page.waitForSelector('text=This city is the portfolio'); // Which it does not say to whoever has read something.
  await calm('opening the first page', () => p.key('Space'), 800);
  await calm('closing it', () => p.key('Space'), 800);
  await calm('taking off', () => p.key('Space'), 1500);
  ok((await p.game()).phase === 'flying', 'not in the air');
}, {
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

test('start: FLY YOURSELF goes to the seat, and says what this is', async (p) => {
  await p.boot();
  ok((await p.byHand()) && (await p.game()).view === 'first', 'should be in the seat, with the controls');
  await p.page.waitForSelector('text=This city is the portfolio');
  await p.page.waitForSelector('text=READ ABOUT');
  await p.page.locator('.hud__to button', { hasText: 'Projects' }).waitFor();
});

// --- The portfolio --------------------------------------------------------
const PLACES = [0, 1, 2, 3].map((pad) => SECTIONS.find((s) => s.pad === pad));
test('bar: every place opens in flight, and closing it leaves you standing there', async (p) => {
  await p.start();
  await p.put(0, 90, -200, { speed: 30 });
  for (const { id, label } of PLACES) {
    await p.page.click(`.bar nav >> text=${label}`);
    await p.reading(id);
    ok((await p.page.locator('.page h1').getAttribute('aria-label')).toUpperCase() === label, `${label} has the wrong heading`);
    ok((await p.page.locator('.bar [aria-current=page]').textContent()).toUpperCase() === label, `${label} is not marked in the bar`);
  }
  ok((await p.page.locator('.bar nav button').count()) === PLACES.length, 'the bar is not the four places');
  await p.page.keyboard.press('Escape');
  await p.phase('landed');
  await p.wait(1400);
  const g = await p.game();
  ok(g.pad === 3 && g.onPad && g.prompt === 'NEXT', `left at pad ${g.pad + 1} with ${g.prompt}`);
  const f = await p.flight();
  ok(f.onGround && f.pos.x === -149 && f.pos.z === 240, `the aircraft is at ${f.pos.x}, ${f.pos.z}`);
  const off = await p.page.evaluate(() => {
    const c = window.__camera.position, f = window.__flight.pos;
    return Math.hypot(c.x - f.x, c.z - f.z);
  });
  ok(off < 4, `camera is ${off.toFixed(1)}m from the seat`);
});

test('board: pointing at a row puts it on the panel, a click opens it, a drag does not', async (p) => {
  await p.boot();
  await p.wait(400);
  const [x, y] = await p.board(5); // SKILLS, the last row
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
  await p.page.mouse.click(...(await p.board(5)));
  await p.reading('skills');
});

test('places: a name over the roofs flies there, can be flown by hand, and opens at once', async (p) => {
  await p.driven();
  await p.wait(400);
  const names = p.page.locator('.places button[data-on=true]');
  ok((await names.count()) >= 1, 'no names in sight from the first pad');
  await names.filter({ hasText: 'EXPERIENCE' }).click();
  await p.phase('flying');
  await p.page.waitForSelector('text=FLYING TO');
  await p.wait(3500);
  const up = await p.flight();
  ok(up.pos.y > 12 && up.pos.z > 1, `after four seconds it is at ${up.pos.y.toFixed(0)} m, ${up.pos.z.toFixed(0)} m on`);
  await p.page.click('text=FLY IT YOURSELF');
  await p.wait(200);
  ok(await p.byHand(), 'did not hand over');
  await p.key('KeyW', 500);
  await p.page.waitForSelector('text=YOU ARE FLYING TO');
  await p.key('Space');
  await p.wait(200);
  ok(!(await p.byHand()), 'SPACE did not give it back');
  await p.key('Space');
  await p.reading('experience');
  await p.wait(200);
  ok((await p.flight()).pos.z === 576, 'the aircraft is not where the page belongs');
});

test('manual: chosen at the start, taught on the way, and flown from pad to pad by key', async (p) => {
  await p.boot();
  ok(await p.byHand(), 'chose to fly and was not let');
  await p.key('Space');
  await p.reading('about');
  await p.key('Space');
  await p.phase('landed');
  await p.page.waitForSelector('text=TAKE OFF FOR PROJECTS');
  await p.key('Space');
  await p.phase('flying');
  // Thinking better of it on the way up must not spoil the next one.
  await p.wait(400);
  await p.page.locator('.bar nav button', { hasText: 'ABOUT' }).click();
  await p.reading('about');
  await p.page.keyboard.press('Escape');
  await p.phase('landed');
  await p.page.waitForSelector('text=TAKE OFF FOR PROJECTS');
  await p.key('Space');
  await p.phase('flying');
  // By itself, for whoever asked to go.
  await p.page.waitForFunction(() => window.__flight.pos.y > 6, null, { timeout: 8000, polling: 50 });
  const g = await p.game();
  ok((await p.byHand()) && g.view === 'first' && g.pad === 1, `seen from ${g.view}, bound for pad ${g.pad + 1}`);
  await p.obey();
  await p.phase('landed');
  const after = await p.game();
  ok(after.pad === 1 && after.onPad && after.grade.score > 70, `came down at pad ${after.pad + 1} with ${after.grade?.score}`);
  ok(after.caught >= 1 && after.rings >= 3, `${after.caught} of ${after.rings} rings`);
  await p.page.waitForSelector('text=YOUR BEST HERE');
  await p.page.waitForFunction(() => window.__game.getState().view === 'first');
  ok(await p.byHand(), 'was put back on the autopilot');
}, { slow: true });

test('manual: SPACE sets it down for whoever is over the pad, and any key takes it back', async (p) => {
  await p.boot();
  await p.key('KeyR');
  await p.phase('flying');
  await p.put(6, 30, -14);
  await p.page.waitForSelector('text=LAND IT FOR ME');
  await p.key('Space');
  await p.wait(700);
  await p.key('KeyW', 250);
  await p.page.waitForSelector('text=LAND IT FOR ME');
  await p.key('Space');
  await p.phase('landed', 15000);
  const g = await p.game();
  ok(g.onPad && g.grade === null && (await p.byHand()), 'should be down, unmarked, and still theirs to fly');
});

test('manual: the keys on the screen are held like the ones on the desk', async (p) => {
  await p.boot();
  await p.key('KeyR');
  await p.phase('flying');
  await p.put(0, 60, 100);
  await p.wait(150);
  const a = await p.flight();
  const key = await p.page.locator('.hud__keys button', { hasText: 'UP' }).boundingBox();
  await p.page.mouse.move(key.x + 10, key.y + 10);
  await p.page.mouse.down();
  await p.wait(900);
  ok((await p.page.locator('.hud__keys [data-down=true] kbd').textContent()) === 'E', 'the key does not show that it is down');
  await p.page.mouse.move(key.x + 400, key.y + 10); // slid off it, and let go there
  await p.page.mouse.up();
  await p.wait(200);
  const b = await p.flight();
  ok(b.pos.y > a.pos.y + 2, `went up ${(b.pos.y - a.pos.y).toFixed(1)} m`);
  ok(b.inThrottle === 0, 'the key stuck');
});

test('who flies: changed on the way, both ways, without a jump', async (p) => {
  await p.driven();
  await p.page.locator('.hud__to button', { hasText: 'EXPERIENCE' }).click();
  await p.phase('flying');
  await p.wait(6500);
  for (const [name, byHand] of [['manual', true], ['auto drive', false], ['manual', true]]) {
    const a = await p.flight();
    await p.page.locator('.views__who button', { hasText: name }).click();
    await p.wait(400);
    const b = await p.flight();
    ok((await p.byHand()) === byHand, `${name} did not take`);
    ok(Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y, b.pos.z - a.pos.z) < 60, `jumped on changing to ${name}`);
    ok((await p.game()).pad === 2, 'forgot where it was going');
  }
});

test('rings: each one puts up a line about the place, and the line opens it', async (p) => {
  await p.driven();
  await p.key('Space');
  await p.phase('flying');
  const lines = p.page.locator('.hud__board button');
  ok((await lines.count()) === 0, 'lines before any ring');
  await p.page.waitForFunction(() => window.__game.getState().caught === 2, null, { polling: 50 });
  ok((await lines.count()) === 2, `${await lines.count()} lines after two rings`);
  await lines.nth(1).click();
  await p.reading('projects');
  ok((await p.game()).item === 1, `opened project ${(await p.game()).item + 1}`);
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

test('views: the seat to begin with, and all the way, and BEST VIEW lets go of it', async (p) => {
  await p.driven();
  await p.page.locator('.hud__to button', { hasText: 'CONTACT' }).click();
  await p.phase('flying');
  await p.wait(2500);
  ok((await p.game()).view === 'first', 'not in the seat');
  await p.pick('camera', 'BEST VIEW');
  await p.page.waitForFunction(() => window.__game.getState().view !== 'first', null, { timeout: 4000 });
  await p.pick('camera', "HELICOPTER'S POV");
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
  await p.reading('projects');
  await p.page.keyboard.press('ArrowRight');
  await p.reading('experience');
  await p.page.click('.page__foot >> text=BACK TO PROJECTS');
  await p.reading('projects');
  await p.page.click('.page__on');
  await p.phase('flying');
  ok((await p.game()).pad === 2, 'flying somewhere else');
});

test('page: opens from any view, beside the place it belongs to, and from a screen in the panel', async (p) => {
  await p.boot();
  await p.pick('camera', '3RD PERSON VIEW');
  await p.page.click('.bar nav >> text=CONTACT');
  await p.reading('contact');
  ok((await p.game()).view === 'stand', 'not beside the place');
  await p.page.keyboard.press('Escape');
  await p.phase('landed');
  await p.page.waitForFunction(() => window.__game.getState().view === 'third', null, { timeout: 3000 });
  await p.pick('camera', '1ST PERSON VIEW');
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
  for (const [label, id] of [['3RD PERSON VIEW', 'third'], ["HELICOPTER'S POV", null], ['1ST PERSON VIEW', 'first']]) {
    await p.pick('camera', label);
    if (id) ok((await p.game()).view === id, `view did not change to ${id}`);
  }
  await p.put(0, 60, 60);
  await p.wait(200);
  const rest = await yaw();
  await p.page.mouse.move(400, 300);
  await p.page.mouse.down();
  await p.page.mouse.move(700, 300, { steps: 6 });
  await p.wait(100);
  ok(Math.abs((await yaw()) - rest) > 0.3, 'dragging did not turn the head');
  await p.page.mouse.up();
  await p.wait(4500);
  near(await yaw(), rest, 0.03, 'view did not recentre');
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
    const { dx, dy, dz, pitch: down } = VIEWS.first;
    const settle = () =>
      p.page.evaluate(async () => {
        // Some of them ask for something that the next frame does.
        for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
        window.__cockpit.switches.guide.value = 0; // sitting back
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
      });
    await settle();
    const wrong = [];
    const look = (yaw, pitch, zoom) =>
      p.page.evaluate(
        ([yaw, pitch, zoom]) => {
          // Held there: left alone, the head drifts back to straight ahead.
          clearInterval(window.__held);
          window.__held = setInterval(() => Object.assign(window.__cockpit.look, { yaw, pitch, zoom }), 2);
          return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))));
        },
        [yaw, pitch, zoom],
      );
    const snapshot = () =>
      p.page.evaluate(() => {
        const { state, switches } = window.__cockpit;
        const { clock: _c, driven: _d, drifted: _r, flashed: _f, guide: _g, ...rest } = switches;
        const { phase, section, item } = window.__game.getState();
        return JSON.stringify([{ ...state.getState(), hover: null, worked: null, answer: '' }, rest, { ...localStorage }, phase, section, item]);
      });
    for (const { id, min, max } of pieces) {
      const { label, act } = COCKPIT[id];
      const middle = min.map((v, i) => (v + max[i]) / 2);
      const [x, y, z] = [middle[0] - SEAT.x - dx, middle[1] - SEAT.y - dy, middle[2] - SEAT.z - dz];
      let aim = 0;
      let away = z;
      for (let i = 0; i < 4; i++) {
        aim = Math.max(Math.atan2(y, Math.hypot(x, away)) + down, -0.83); // as far as a neck goes
        away = z - headBack(0, -aim);
      }
      await look(Math.atan2(-x, -away), aim, aim < -0.82 ? 1 : 0.3);
      let at;
      // A bent lever's middle can be thin air; anywhere on it will do.
      let found = false;
      for (const [ox, oy] of [[0, 0], [0, 5], [0, -5], [-5, 0], [5, 0], [-9, -7], [9, -7], [-12, 0], [12, 0], [0, 0]]) {
        at = await p.place(middle); // Every time: a head that has far to go is still on its way.
        await p.page.mouse.move(at[0] + ox - 1, at[1] + oy);
        await p.page.mouse.move(at[0] + ox, at[1] + oy);
        found = (await p.page.evaluate(() => window.__cockpit.state.getState().hover)) === `c${id}`;
        if (found) break;
        await p.page.evaluate(() => new Promise(requestAnimationFrame)); // a busy machine may owe us one
      }
      if (!found) {
        const over = await p.page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e?.tagName === 'CANVAS' ? 'nothing' : e?.className || e?.tagName; }, at);
        wrong.push(`${label} is not under the pointer at ${at.map(Math.round)}, with ${over} over it`);
      }
      if (!found || act.run === 'leave' || act.run === 'fullScreen') continue;
      const before = await snapshot();
      await p.page.mouse.down();
      await p.page.mouse.up();
      if (LASTING.some((k) => k in act) && (await snapshot()) === before) wrong.push(`${label} did nothing`);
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
  await p.page.mouse.click(...(await p.place(PANE(1))));
  await p.wait(900);
  ok((await zoom()) < 0.8, 'did not lean in');
  await p.page.mouse.click(...(await p.place(PANE(1))));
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

  const stick = AIRCRAFT.levers[0];
  const [x, y] = await p.place([(stick.min[0] + stick.max[0]) / 2, stick.max[1] - 0.05, stick.min[2] + 0.12], 'levers');
  ok(y < 720, `the stick is out of sight at ${y.toFixed(0)}`);
  await p.page.mouse.move(x - 1, y);
  await p.page.mouse.move(x, y);
  ok((await p.page.evaluate(() => window.__cockpit.state.getState().hover)) === 'l0', 'the stick is not under the pointer');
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
  await p.page.waitForSelector(`text=${g.radio}`);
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
  await p.page.click('text=FLY ME TO ABOUT');
  await p.phase('flying');
  await p.phase('landed');
  ok((await p.game()).onPad && !(await p.byHand()), 'was not flown back to the pad');
});

test('landing: by hand on another pad, it is that one that opens', async (p) => {
  await p.start();
  await p.land(-149, 240);
  const g = await p.game();
  ok(g.pad === 3 && g.section === 'contact' && g.prompt === 'READ', `on pad ${g.pad + 1}, showing ${g.section}`);
});

test('landing: lifting off again returns to flying', async (p) => {
  await p.start();
  await p.land();
  await p.page.keyboard.down('KeyE');
  await p.phase('flying');
  await p.wait(500);
  await p.page.keyboard.up('KeyE');
  const g = await p.game();
  ok(g.grade === null && g.radio === null, 'old verdict still showing in the air');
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
test('tour: all four places by one yellow button, flown and landed by itself, with no shader compiled after start', async (p) => {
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
  await p.enter();
  await p.page.evaluate(() => window.__game.getState().choose(null)); // BEST VIEW, which goes through all of them
  for (let pad = 0; pad < 4; pad++) {
    await p.reading(PLACES[pad].id);
    await p.wait(1100);
    const g = await p.game();
    ok(g.pad === pad && g.onPad, `reading on pad ${g.pad + 1}, expected ${pad + 1}`);
    ok(g.grade === null && g.radio === null, 'marked a landing nobody flew');
    await check(`reading at pad ${pad + 1}`);
    await p.page.click('.page__on');
    if (pad === 3) break;
    await p.phase('flying');
    for (const view of ['stand', 'third', 'first', 'stand']) {
      await p.page.waitForFunction((v) => window.__game.getState().view === v, view, { polling: 50 });
      await p.wait(1500);
      await check(`on the way to pad ${pad + 2}, seen from ${view}`);
    }
    await p.phase('landed');
    const { caught, rings } = await p.game();
    ok(rings >= 3 && caught === rings, `the autopilot went through ${caught} of ${rings} rings`);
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
    await p.pick('sky', name);
    await p.wait(3200);
    seen[name] = await light(p);
  }
  ok(seen.night.bright < seen.dusk.bright && seen.dusk.bright * 3 < seen.day.bright, `night ${seen.night.bright}, dusk ${seen.dusk.bright}, day ${seen.day.bright}`);
  ok(seen.haze.far < 1000 && seen.rain.far < 3000 && seen.clear.far > 5000, `can see ${seen.haze.far}, ${seen.rain.far}, ${seen.clear.far}`);
  await p.pick('sky', 'night');
  await p.page.reload();
  await p.boot();
  ok((await p.page.locator('#sky button[aria-pressed=true]').first().textContent()) === 'night', 'forgot that it was night');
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
  await p.pick('sky', 'live');
  await p.page.waitForSelector(`text=/SKY: NIGHT, RAIN, AS IT IS ${SKY_AT ? `OVER ${SKY_AT.name}` : 'OUTSIDE'}/i`);
  const { latitude, longitude } = SKY_AT ?? HERE;
  ok(asked.length === 1, `asked ${asked.length} times`);
  const url = new URL(asked[0].url());
  ok(url.searchParams.get('latitude') === latitude.toFixed(1) && url.searchParams.get('longitude') === longitude.toFixed(1), `sent ${url.search}`);
  ok(!asked[0].headers().referer, 'said where it came from');
  await p.pick('sky', 'day');
  ok((await p.page.locator('.views__live').getAttribute('aria-pressed')) === 'false', 'still live after picking one by hand');
}, { context: { geolocation: HERE, permissions: ['geolocation'] } });

test('sky: LIVE without a place or a network still goes by the clock', async (p) => {
  await p.boot();
  await p.pick('sky', 'live');
  await p.page.waitForSelector('text=BY YOUR CLOCK');
}, { block: 'https://api.open-meteo.com/**', context: { geolocation: HERE, permissions: ['geolocation'] }, errors: true });

// --- Settings -------------------------------------------------------------
test('settings: holds the aircraft, and resumes without a jump', async (p) => {
  await p.start();
  await p.wait(1500); // for the head to sit back
  await p.put(0, 60, 0, { speed: 40 });
  await p.page.click('text=SETTINGS');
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

test('settings: settings apply, and survive a reload', async (p) => {
  await p.start();
  await p.page.click('text=SETTINGS');
  const width = () => p.page.evaluate(() => document.querySelector('canvas').width);
  await p.page.click('.choice:has(legend:text("QUALITY")) >> text=HIGH');
  await p.wait(400);
  const high = await width();
  await p.page.click('.choice:has(legend:text("QUALITY")) >> text=LOW');
  await p.wait(400);
  ok((await width()) < high, 'LOW is not a lower resolution');
  await p.page.click('text=FLIGHT NUMBERS');
  ok((await p.page.locator('.hud__strip').count()) === 0, 'the numbers are still showing');
  await p.page.click('.choice:has(legend:text("AIRSPEED")) >> text=HIGH');
  await p.page.reload();
  await p.start();
  ok((await p.page.locator('.hud__strip').count()) === 0, 'the numbers came back');
  ok((await width()) < high, 'quality setting was forgotten');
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
    await p.page.click('text=SETTINGS');
    await p.page.waitForSelector('text=YOUR LANDINGS: 1');
  }, {
    // Written over whatever keys the stores really use, once, before the reload.
    before: async (page) => {
      await page.locator('.boot__enter').first().click();
      await page.locator('.boot__enter', { hasText: 'FLY YOURSELF' }).click();
      await page.waitForFunction(() => window.__game?.getState().phase === 'landed', null, { timeout: 30000 });
      await page.click('text=SETTINGS');
      await page.click('text=SUBTITLES');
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
  await p.page.waitForSelector('.boot__sky');
  ok((await p.page.locator('.boot__enter').count()) === 1, 'asks who flies, with nothing to fly with');
  await p.page.locator('.boot__enter').tap();
  await p.reading('about');
  await p.wait(700); // for it to have slid in
  const box = await p.page.locator('.page').boundingBox();
  ok(box.x >= 0 && box.x + box.width <= 391 && box.height > 600, `page does not fill the screen: ${JSON.stringify(box)}`);
  await p.page.locator('.bar nav button', { hasText: 'CONTACT' }).tap();
  await p.reading('contact');
  await p.page.locator('.page__head button').tap();
  await p.phase('landed');
  await p.wait(1200);
  await p.page.locator('.hud__prompt').first().tap();
  await p.phase('flying');
  await p.reading('projects', 40000); // by itself, once it is down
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

await Promise.all(
  Array.from({ length: PARALLEL }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) await runCase(c);
  }),
);
await server.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
