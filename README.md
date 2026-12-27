# PORTFOLIO

A portfolio laid out as a city. A helicopter flies you between its four places: About, Education and
Experience, Projects, and Achievements.

Start at [`docs/START_HERE.md`](docs/START_HERE.md). Build rules are in
[`CLAUDE.md`](CLAUDE.md); current state is in [`docs/PROGRESS.md`](docs/PROGRESS.md).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server on http://localhost:5173 |
| `npm run admin` | The panel to change the content with, see [Content](#content) |
| `npm run check` | Architectural boundary check (see below) |
| `npm run lint` | oxlint |
| `npm run build` | `check` → typecheck → production build |
| `npm test` | vitest, over `src/`, `api/` and `admin/` |
| `npm run test:e2e [-- name]` | Flies the real site in Chrome: controls, phases, menus, failures, phone |

On any build, `?rails` forces the phone version and `/portfolio` is the plain page.

## Using it

Click a row of the board outside, a screen, a key, a lamp or a name in the bar to read. Click a name over the city to go
there. Space does whatever the prompt says, Escape goes back, the arrow keys turn pages.

A loader comes first, for two or three seconds, and does all of the heavy work.
Then a studio: the owner's name across the window, the helicopter in front of it, and twelve skills
going by behind it. Click one to read about them. The round arrows, or the left and right keys, bring the helicopter back in another
colour for another hour of the day, which is the hour the city will have. It starts at night. Portfolio is the plain page.

Fly goes through three short sheets: the story, where to watch from (1st, 2nd or 3rd person, with a picture of each)
and who flies:

- **The pilot flies.** Sit back. You are flown from place to place, and only say which to explore. Take over at any time.
- **You fly, arrows show the way.** Yellow arrows run ahead of you to the next pad. They only point.
- **You fly, and explore.** No arrows, and nowhere you have to be.

There is a pilot in the right-hand seat, who tells the rest of the story as you go. Everything that can be changed is
behind Menu, at the top right: who flies, the view, the sky (DAY, DUSK, NIGHT; CLEAR, HAZE, RAIN; or LIVE for the real
time and weather outside), sound, subtitles, flight numbers, picture quality, the keys, and a list of the whole cockpit.

On every pad there is one button at the bottom left: press Space to explore this helipad. With the pilot flying, the
page also opens by itself after a moment. Once it has been read, Space goes on to the next.

At the bottom right are five small buttons: the hour, the weather, the sound, the view, and a list of the helipads to fly to next.
Drag to look round: right looks right, and down looks down.

To fly by hand: W go, S brake and back, A/D turn, E/Q up and down (Shift/Ctrl also work), or drag the stick. Let go and
it hovers. The keys are listed on the way in, and under Menu. Space gives it back to the pilot, and over a pad has it
set down for you. R is a landing to practise.

## Content

    npm run admin

opens a panel in the browser where everything the site says about its owner can be changed: add, edit, hide, delete, put in
another order, choose a picture or a new CV, add sections of your own, and see the real page beside it while typing. So can what
the pilot says, the hour and the view a first visit starts with, and the colours, each with a button back to how it was. The first time, it asks for a
password of your own. It runs on this computer only and is not part of the site. **Save** writes to the project on this computer;
the panel then shows what to type to put it online. Forgot the password? Delete `.env.admin.local` and open the panel again.

**All of it is in one file, `src/content/portfolio.json`**, which can be edited by hand as well; what each field is for is in
`portfolio.ts` beside it. The boards on the terminals, the cockpit, the pages, the search and the plain page all follow. Lists
can be any length but empty, except `own`, the sections you add yourself. `start`, `colours` and `pilot` are there once something of
them is not as it was built. Pictures and the CV are in `public/`. What has `"hidden": true` stays in the file and is left out of the
site, but whoever can read the repository can read it. What is still `PLACEHOLDER` shows as a neutral
stand-in ("PROJECT 1"), never as the word.

The facts in it are from the resume. `awards` have a helipad and a page of their own, and each can go with a project, by its
name. `band` is what goes by on the start screen. What a project measured is written in its text. `public/resume.pdf` is the CV
behind OPEN THE CV.

`SKY_AT` in `portfolio.ts` is for LIVE: everybody sees the sky over New Delhi, and nobody is asked where they
are. Set to `null`, it asks each visitor for their own rough position.

The title and description that search engines and shared links show are under `site`. Still marked `TODO(content)`: the tower's lines in
`src/content/radio.ts`. Radio lines still reading `PLACEHOLDER` are not shown in production.

## Deploying

Vercel builds and publishes whatever is pushed to `main`. The `/portfolio` rewrite is in
`vercel.json`. The global logbook in `api/` is optional and off by default; `.env.example`
says how to turn it on.

## The cockpit

Every knob, switch, key and screen works: point for what it is and what it is for, click to work it, drag a knob
or a lever, right-click or Shift-click to go back a step, scroll to lean in. What each one does is a line in
`src/content/cockpit.ts`, and what it says about itself is one in `src/content/discover.ts`. A click on the lower panel
brings it close, and a click beside it goes back. In the seat you are asked first whether you want a quick look at the
buttons: eight short steps. *What do these do?* in the corner shows them later. The menu counts how many of the 196 have been tried.

The story and the pilot's lines are in `src/content/story.ts`.

## Models

The aircraft is "EC 135" by GRIP420, CC BY 4.0, changed by `scripts/build-aircraft.mjs` and
`scripts/build-livery.py`. The pilot is out of the same model, in a suit of our own. The credit line at the foot of the menu is a condition of that licence. The city
is generated in code. See `docs/ARCHITECTURE.md`.

`node scripts/shoot-views.mjs`, with `npm run dev` up, takes the three pictures of the views again.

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
