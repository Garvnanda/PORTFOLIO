/**
 * The three pictures the way in asks "where do you want to sit?" with, taken of the city itself:
 * public/views/{first,heli,third}.webp. Run by hand, with `npm run dev` up, when what they show
 * has changed.
 *
 *   node scripts/shoot-views.mjs [http://localhost:5173]
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const SIZE = { width: 960, height: 600 };
/** Over the river, on the way to Projects, by the lights of the town. */
const AT = { x: 0, y: 58, z: 150 }; // m
const TURNED = { first: [150, 20], heli: [0, -30], third: [-225, 32] }; // px of dragging, to have the pilot or a side in it
const executablePath = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));

const browser = await chromium.launch({ executablePath, headless: false, args: ['--headless=new', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: SIZE });
await page.goto(`${process.argv[2] ?? 'http://localhost:5173'}/?noperf`);
await page.waitForSelector('.boot[data-ready=true]', { timeout: 40000 });
await page.locator('.boot__enter').first().click();
for (let i = 0; i < 2; i++) await page.locator('.page__on').click();
await page.locator('.boot__ways button').nth(1).click();
await page.waitForFunction(() => !document.querySelector('.boot'));
await page.addStyleTag({ content: '#root *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });

const session = await page.context().newCDPSession(page);
mkdirSync('public/views', { recursive: true });
for (const [view, [x, y]] of Object.entries(TURNED)) {
  await page.evaluate(([view, at]) => {
    window.__game.getState().choose(view);
    const f = window.__flight;
    Object.assign(f.pos, at);
    Object.assign(f.prevPos, at);
    Object.assign(f, { heading: 0.35, prevHeading: 0.35, speed: 18, vs: 0, onGround: false, rotor: 1 });
  }, [view, AT]);
  await page.waitForTimeout(900); // the camera gets there
  await page.mouse.move(480, 200);
  await page.mouse.down();
  await page.mouse.move(480 + x, 200 + y, { steps: 6 });
  await page.waitForTimeout(500);
  const { data } = await session.send('Page.captureScreenshot', { format: 'webp', quality: 82 });
  await page.mouse.up();
  writeFileSync(`public/views/${view}.webp`, Buffer.from(data, 'base64'));
}
await browser.close();
