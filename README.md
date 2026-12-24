# PORTFOLIO

A browser flight simulator portfolio, flown from the pilot's seat.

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

## Controls

W/S forward and back, A/D bank, E/Q up and down (Shift/Ctrl also work), Space for whatever
the prompt says, R to go back to the approach.

## Content

Everything marked `TODO(content)` is the owner's to write: `src/content/chapters.ts`,
`src/content/radio.ts`, `src/content/profile.ts`, and the title in `index.html`. Radio lines
still reading `PLACEHOLDER` are not shown in production builds.

## Deploying

`vercel login`, then `vercel --prod`. Headers and the `/portfolio` rewrite are in
`vercel.json`. The global logbook in `api/` is optional and off by default; `.env.example`
says how to turn it on.

## Models

All our own, generated in code. See `docs/ARCHITECTURE.md`.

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
