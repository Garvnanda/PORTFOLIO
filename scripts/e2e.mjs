/**
 * Drives the real site in a real Chrome and checks what unit tests cannot: that the
 * keys, phases, menus and fallbacks work together. `npm run test:e2e`.
 *
 *   node scripts/e2e.mjs [name filter]
 *
 * Uses the Chrome already installed (set CHROME to point elsewhere) and a development
 * build in node_modules/.tmp, because the `window.__flight` handles only exist in one.
 */
import { existsSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { build, preview } from 'vite';

const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find((p) => p && existsSync(p));
const OUT = 'node_modules/.tmp/e2e';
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
        return { phase: s.phase, pad: s.pad, prompt: s.prompt, grade: s.lastGrade, radio: s.radio, lost: s.lost, view: s.view, caption: s.caption, tier: s.autoTier };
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
    async boot(tap = false) {
      const battery = page.locator('.boot__battery');
      await (tap ? battery.tap() : battery.click());
      await self.phase('briefing');
      await page.waitForFunction(() => !document.querySelector('.boot'), null, { timeout: 5000 });
    },
    async start() {
      await self.boot();
      await self.key('Space');
      await self.phase('flying');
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
test('boot: skip link is there first, battery works from the keyboard', async (p) => {
  ok(await p.page.locator('.skip-link').isVisible(), 'skip link missing before boot');
  ok((await p.game()).phase === 'boot', 'should start in boot');
  await p.key('KeyR');
  ok((await p.game()).phase === 'boot', 'R did something during boot');
  await p.page.locator('.boot__battery').focus();
  await p.page.keyboard.press('Enter');
  await p.phase('briefing');
  ok((await p.game()).prompt === 'START', 'no START prompt');
  const before = await p.flight();
  await p.key('KeyW', 500);
  near((await p.flight()).pos.z, before.pos.z, 0.001, 'aircraft moved before START');
});

test('boot: START works by clicking the prompt', async (p) => {
  await p.boot();
  await p.page.click('.hud__prompt');
  await p.phase('flying');
});

// --- Controls -------------------------------------------------------------
const CONTROLS = [
  [['KeyW', 'ArrowUp'], 'forward', (a, b) => b.speed > 3 && b.pos.z > a.pos.z],
  [['KeyS', 'ArrowDown'], 'back', (a, b) => b.speed < -0.5 && b.pos.z < a.pos.z],
  [['KeyD', 'ArrowRight'], 'right', (a, b) => b.pos.x < a.pos.x - 0.2],
  [['KeyA', 'ArrowLeft'], 'left', (a, b) => b.pos.x > a.pos.x + 0.2],
  [['KeyE', 'ShiftLeft'], 'up', (a, b) => b.pos.y > a.pos.y + 1],
  [['KeyQ', 'ControlLeft'], 'down', (a, b) => b.pos.y < a.pos.y - 1],
];
test('controls: every key and its alias moves the aircraft the right way', async (p) => {
  await p.start();
  for (const [keys, what, moved] of CONTROLS) {
    for (const key of keys) {
      await p.put(0, 60, -300);
      const a = await p.flight();
      await p.key(key, 1300);
      ok(moved(a, await p.flight()), `${key} should move ${what}`);
    }
  }
});

test('controls: letting go settles into a hover', async (p) => {
  await p.start();
  await p.put(0, 60, -600, { speed: 30, vs: 3, collective: 0.6 });
  await p.wait(9000);
  const f = await p.flight();
  near(f.speed, 0, 1, 'still moving');
  near(f.vs, 0, 0.1, 'still climbing');
});

test('controls: losing focus releases a held key', async (p) => {
  await p.start();
  await p.put(0, 60, -600);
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
    ok(f.pos.y >= 0, `under the ground at ${at}`);
  }
});

test('controls: a ten second freeze does not teleport the aircraft', async (p) => {
  await p.start();
  await p.put(0, 60, -900, { speed: 40 });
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
    await p.page.click(`text=${label}`);
    if (id) ok((await p.game()).view === id, `view did not change to ${id}`);
  }
  await p.put(0, 60, -600);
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

test('landing: hard, and off the pad, both score lower but never fail', async (p) => {
  await p.start();
  await p.put(0, 4, 0, { vs: -5, collective: -1 });
  await p.page.keyboard.down('KeyQ');
  await p.phase('landed');
  await p.page.keyboard.up('KeyQ');
  const hard = (await p.game()).grade;
  ok(hard.onPad && hard.score < 80, `hard landing scored ${hard.score}`);
  await p.key('KeyR');
  await p.phase('flying');
  await p.land(40, -60);
  const field = (await p.game()).grade;
  ok(!field.onPad && field.score < 80, `field landing scored ${field.score}`);
  await p.wait(300);
  ok((await p.game()).prompt === 'OPEN CHAPTER' || (await p.game()).prompt === null, 'odd prompt in a field');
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

test('rewind: R in the air and on the pad, and the hint when lost', async (p) => {
  await p.start();
  await p.put(0, 60, 200);
  await p.page.waitForSelector('text=BACK TO THE APPROACH');
  await p.key('KeyR');
  await p.wait(150);
  ok((await p.flight()).pos.z < -800, 'R did not rewind');
  await p.wait(200);
  ok(!(await p.game()).lost, 'still lost after rewinding');
  await p.land();
  await p.key('KeyR');
  await p.phase('flying');
  ok((await p.game()).grade === null, 'grade survived the rewind');
});

// --- Chapter --------------------------------------------------------------
test('chapter: opens and closes by key, by display and by clicking away', async (p) => {
  await p.start();
  await p.land();
  await p.key('Space');
  await p.phase('chapter');
  await p.wait(1300);
  ok(await p.page.locator('.fms__foot button').isVisible(), 'no close button');
  await p.key('KeyR');
  await p.key('KeyE', 300);
  ok((await p.game()).phase === 'chapter' && (await p.flight()).onGround, 'flew off while reading');
  await p.key('Space');
  await p.phase('landed');
  await p.wait(1300);
  ok((await p.game()).prompt === 'DEPART', 'should offer DEPART once read');
  await p.clickDisplay();
  await p.phase('chapter');
  await p.wait(1300);
  await p.key('Space');
  await p.phase('landed');
  await p.wait(1300);
  await p.key('KeyR');
  await p.phase('flying');
  await p.land();
  await p.wait(300);
  ok((await p.game()).prompt === 'OPEN CHAPTER', 'a new landing should offer the chapter again');
  await p.clickDisplay();
  await p.phase('chapter');
  await p.wait(1300);
  await p.page.mouse.click(60, 400);
  await p.phase('landed');
});

test('chapter: the page lies exactly on the panel, and only while the camera is still', async (p) => {
  await p.start();
  await p.land();
  const shown = () => p.page.locator('.fms').count();
  ok((await shown()) === 0, 'page is up before the chapter is open');
  await p.key('Space');
  await p.phase('chapter');
  ok((await shown()) === 0, 'page is up while the camera is moving');
  await p.page.waitForSelector('.fms');
  await p.wait(300);
  const page = await p.page.locator('.fms').boundingBox();
  const panel = await p.display();
  near(page.x, panel.left, 3, 'left edge');
  near(page.x + page.width, panel.right, 3, 'right edge');
  near(page.y, panel.top, 3, 'top edge');
  near(page.y + page.height, panel.bottom, 3, 'bottom edge');
  await p.key('Space');
  await p.phase('landed');
  ok((await shown()) === 0, 'page is up on the way back to the seat');
});

test('chapter: hammering Space never strands the camera', async (p) => {
  await p.start();
  await p.land();
  for (let i = 0; i < 25; i++) {
    await p.key('Space');
    await p.wait(70);
    if ((await p.game()).phase === 'board') await p.page.keyboard.press('Escape');
  }
  await p.wait(1500);
  const { phase } = await p.game();
  if (phase === 'chapter') await p.key('Space');
  if (phase === 'board') await p.page.keyboard.press('Escape');
  await p.wait(1500);
  ok((await p.game()).phase === 'landed', `ended in ${(await p.game()).phase}`);
  const off = await p.page.evaluate(() => {
    const c = window.__camera.position, f = window.__flight.pos;
    return Math.hypot(c.x - f.x, c.z - f.z);
  });
  ok(off < 3, `camera is ${off.toFixed(1)}m from the seat`);
});

// --- Departure board and cruise -------------------------------------------
const depart = async (p) => {
  await p.key('Space');
  await p.phase('chapter');
  await p.wait(1250);
  await p.key('Space');
  await p.wait(1250);
  await p.key('Space');
  await p.phase('board');
};
test('board: arrows wrap, Escape returns, the next unread pad is focused', async (p) => {
  await p.start();
  await p.land();
  await depart(p);
  const row = () => p.page.evaluate(() => document.activeElement?.querySelector('.board__no')?.textContent);
  ok((await row()) === '2', `focused row ${await row()}`);
  for (const [key, want] of [['ArrowDown', '3'], ['ArrowDown', '4'], ['ArrowDown', '1'], ['ArrowUp', '4']]) {
    await p.page.keyboard.press(key);
    ok((await row()) === want, `${key} went to row ${await row()}, not ${want}`);
  }
  await p.page.keyboard.press('Escape');
  await p.phase('landed');
});

test('board: weather choice reaches the approach', async (p) => {
  await p.start();
  await p.land();
  await depart(p);
  await p.page.click('text=/^CROSSWIND$/');
  await p.page.locator('.board button').nth(1).click();
  await p.phase('cruise');
  await p.key('KeyR');
  await p.key('Space');
  await p.phase('flying');
  const g = await p.game();
  ok(g.pad === 1, `arrived at pad ${g.pad + 1}`);
  await p.put(0, 60, -300);
  await p.wait(1500);
  ok(Math.abs((await p.flight()).pos.x) > 1, 'no wind on a crosswind approach');
});

test('tour: all four pads, stamped, with no shader compiled after start', async (p) => {
  await p.start();
  const programs = () => p.page.evaluate(() => window.__budget());
  const first = await programs();
  for (let pad = 0; pad < 4; pad++) {
    await p.land();
    ok((await p.game()).pad === pad, `on pad ${(await p.game()).pad + 1}, expected ${pad + 1}`);
    await depart(p);
    ok((await p.page.locator('.board__stamp[data-stamped=true]').count()) === pad + 1, 'stamp missing');
    const b = await programs();
    ok(b.programs <= first.programs, `${b.programs - first.programs} shaders compiled in flight`);
    ok(b.drawCalls <= 100 && b.triangles <= 150000, `over budget: ${b.drawCalls} calls, ${b.triangles} triangles`);
    if (pad < 3) {
      await p.page.keyboard.press('Enter');
      await p.phase('flying');
    }
  }
}, { slow: true });

// --- Overhead panel -------------------------------------------------------
test('overhead: holds the aircraft, and resumes without a jump', async (p) => {
  await p.start();
  await p.put(0, 60, -900, { speed: 40 });
  await p.page.click('text=OVERHEAD');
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

test('overhead: settings apply, and survive a reload', async (p) => {
  await p.boot();
  await p.page.click('text=OVERHEAD');
  const width = () => p.page.evaluate(() => document.querySelector('canvas').width);
  await p.page.click('.choice:has(legend:text("QUALITY")) >> text=HIGH');
  await p.wait(400);
  const high = await width();
  await p.page.click('.choice:has(legend:text("QUALITY")) >> text=LOW');
  await p.wait(400);
  ok((await width()) < high, 'LOW is not a lower resolution');
  await p.page.click('text=/^HUD$/');
  ok(!(await p.page.locator('.hud__strip').isVisible()), 'HUD still showing');
  await p.page.click('.choice:has(legend:text("AIRSPEED")) >> text=HIGH');
  await p.page.click('text=FASTEN SEAT BELT');
  await p.page.reload();
  await p.boot();
  ok(!(await p.page.locator('.hud__strip').isVisible()), 'HUD setting was forgotten');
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

for (const [name, junk] of [['not JSON', '{{{'], ['wrong shape', '{"state":{"flights":"x","best":7,"stamps":null,"quality":9,"hud":"no"},"version":0}'], ['null', 'null']]) {
  test(`storage: corrupt (${name})`, async (p) => {
    await p.start();
    await p.land();
    await p.page.click('text=OVERHEAD');
    await p.page.waitForSelector('text=1 LANDING');
  }, {
    // Written over whatever keys the stores really use, once, before the reload.
    before: async (page) => {
      await page.locator('.boot__battery').click();
      await page.waitForFunction(() => window.__game?.getState().phase === 'briefing', null, { timeout: 30000 });
      await page.click('text=OVERHEAD');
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

test('reduced motion: chapter opens without the camera move', async (p) => {
  await p.start();
  await p.land();
  await p.key('Space');
  await p.phase('chapter');
  await p.wait(200);
  const d = await p.page.evaluate(() => window.__camera.position.y - window.__flight.pos.y);
  await p.wait(900);
  near(await p.page.evaluate(() => window.__camera.position.y - window.__flight.pos.y), d, 0.01, 'camera still travelling');
}, { context: { reducedMotion: 'reduce' } });

// --- Phone and page -------------------------------------------------------
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true };
test('phone: flies itself, reads, and departs by touch alone', async (p) => {
  await p.boot(true);
  await p.page.locator('.hud__prompt').tap();
  await p.phase('flying');
  await p.put(0, 26, -30, { speed: 2 });
  await p.phase('landed', 60000);
  ok((await p.game()).grade.onPad, 'autopilot missed the pad');
  await p.page.locator('.hud__prompt').tap();
  await p.phase('chapter');
  await p.wait(1300);
  const box = await p.page.locator('.fms').boundingBox();
  ok(box.x >= 0 && box.x + box.width <= 391, `display is off the screen: ${JSON.stringify(box)}`);
  await p.page.locator('.fms__foot button').tap();
  await p.phase('landed');
  await p.wait(1300);
  await p.page.locator('.hud__prompt').tap();
  await p.phase('board');
  await p.page.locator('.board button').nth(1).tap();
  await p.phase('cruise');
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
    await page.waitForSelector('.boot__battery');
    await page.click('.skip-link');
    await page.waitForSelector('.plate');
  }, { path: '/portfolio', context });
}

// --- Runner ---------------------------------------------------------------
if (!CHROME) throw new Error('Chrome not found. Set CHROME to its path.');
process.env.NODE_ENV = 'development';
await build({ mode: 'development', logLevel: 'error', build: { outDir: OUT, emptyOutDir: true } });
const server = await preview({ mode: 'development', logLevel: 'error', build: { outDir: OUT }, preview: { port: 0 } });
const base = server.resolvedUrls.local[0].replace(/\/$/, '');

const filter = process.argv[2] ?? '';
const queue = cases.filter((c) => c.name.includes(filter)).sort((a, b) => !!b.options.slow - !!a.options.slow);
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
    if (options.init) await page.addInitScript(options.init);
    if (options.block) await page.route(options.block, (r) => r.abort());
    await page.goto(`${base}${options.path ?? '/'}${options.path ? '' : '?noperf'}`);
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
