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
| `npm test` | vitest, over `src/sim/` |
| `node scripts/build-models.mjs <name> [size]` | `assets-src/<name>/x` → `public/models/<name>.glb` |

`?demo=heli` on the dev server opens the asset viewer for the helicopter and the
pad — orbit, cockpit and rotor toggle, no sim. It is a fixture; see
`src/ui/HeliDemo.tsx`.

## Third-party assets

Both 3D models are CC-BY-4.0 and require credit on the page, which
`src/content/credits.ts` renders:

- `EC 135` by GRIP420 — https://sketchfab.com/3d-models/ec-135-ec30f802c6ac43a8843948fbadb674d2
- `Heliport Helipad air base helicopter` by ahmagh2e — https://sketchfab.com/3d-models/heliport-helipad-air-base-helicopter-5bc89e02a58b4ebca7404e5e35da2481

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
```
