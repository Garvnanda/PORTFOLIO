# PORTFOLIO

A portfolio laid out as a city. A helicopter flies you between its four places: About, Projects,
Experience and Contact.

Start at [`docs/START_HERE.md`](docs/START_HERE.md). Build rules are in
[`CLAUDE.md`](CLAUDE.md); current state is in [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on http://localhost:5173 |
| `npm run check` | Architectural boundary check (see below) |
| `npm run lint` | oxlint |
| `npm run build` | `check` → typecheck → production build |
| `npm test` | vitest, over `src/sim/`, `src/store/` and `api/` |
| `npm run test:e2e [-- name]` | Flies the real site in Chrome: controls, phases, menus, failures, phone |

On any build, `?rails` forces the phone version and `/portfolio` is the plain page.

## Using it

Click a row of the board outside, a screen, a key, a lamp or a name in the bar to read. Click a name over the city to go
there. Space does whatever the prompt says, Escape goes back, the arrow keys turn pages.

A loader comes first, for two or three seconds, and does all of the heavy work.
Then a studio: the owner's name across the window, the helicopter in front of it, and the projects going by
behind it. Click one to read it. The round arrows, or the left and right keys, bring the helicopter back in another
colour for another hour of the day, which is the hour the city will have. Fly goes on to who flies, Fly yourself or
Automated, and the weather. Portfolio is the plain page. Auto drive and Manual at the bottom right change it at
any time. On Auto drive the white button at the foot of each page flies to the next, and the page there
opens by itself.

Next to them, CAMERA has the three views, starting in the 1ST PERSON VIEW, and BEST VIEW, which picks for you, and SKY has DAY, DUSK, NIGHT;
CLEAR, HAZE, RAIN; or LIVE for the real time and weather outside.

To fly by hand: MANUAL, or drag the stick, or R for a practice landing. W go, S brake and back, A/D turn,
E/Q up and down (Shift/Ctrl also work). The key to press next is lit. Space gives it back to the autopilot,
and over a pad it lands it for you.

## Content

**Everything the site says about its owner is in `src/content/portfolio.ts`.** Edit that one file
and the boards on the terminals, the cockpit, the pages, the search and the plain page all follow. Lists
can be any length. Images and a CV go in `public/`. What is still `PLACEHOLDER` shows as a neutral
stand-in ("PROJECT 1"), never as the word.

The facts in it are from the resume. `AWARDS` go with a project by its name, and show both there and on the
ABOUT page. `public/resume.pdf` is the CV behind OPEN THE CV: replace that file when the resume changes.

`SKY_AT` in the same file is for LIVE: everybody sees the sky over New Delhi, and nobody is asked where they
are. Set to `null`, it asks each visitor for their own rough position.

The title and description are in `index.html`. Still marked `TODO(content)`: the tower's lines in
`src/content/radio.ts`. Radio lines still reading `PLACEHOLDER` are not shown in production.

## Deploying

`vercel login`, then `vercel --prod`. Headers and the `/portfolio` rewrite are in
`vercel.json`. The global logbook in `api/` is optional and off by default; `.env.example`
says how to turn it on.

## The cockpit

Every knob, switch, key and screen works: point for its name, click to work it, drag a knob
or a lever, right-click or Shift-click to go back a step, scroll to lean in. What each one does is a line in
`src/content/cockpit.ts`.

## Models

The aircraft is "EC 135" by GRIP420, CC BY 4.0, changed by `scripts/build-aircraft.mjs` and
`scripts/build-livery.py`. The credit line at the foot of the settings is a condition of that licence. The city
is generated in code. See `docs/ARCHITECTURE.md`.

## The boundary check

`npm run check` runs `scripts/check-boundaries.mjs`, which walks the TypeScript AST
and enforces the two rules oxlint cannot express — it ships neither
`no-restricted-syntax` nor `no-restricted-imports`:

1. **No allocation inside a `useFrame` callback.** No `new`, no array or object
   literals, no allocating array methods. Hoist a module-scope scratch object
   prefixed `_`.
2. **`src/sim/` imports nothing from React or Three.**

It runs as part of `npm run build`, so a violation fails the build.

Known ceiling: rule 1 only sees allocations written directly inside the callback.
An allocation in a helper that `useFrame` calls is invisible to it and stays a
code-review concern — the Chrome DevTools memory sawtooth is the tool for those.

## Layout

```
src/sim/      pure TypeScript, no React, no Three — unit-testable
src/scene/    3D objects, camera, post — never setState, never allocates in the loop
src/ui/       DOM overlays, FMS content, skip page
src/store/    zustand, discrete state only
src/content/  typed placeholder data, zero logic
src/audio/    howler: loops, callouts, radio
api/          optional logbook backend, unused unless configured
```
