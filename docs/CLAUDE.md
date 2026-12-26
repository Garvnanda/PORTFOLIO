# CLAUDE.md

Rules for working in this repo. These override default behaviour. Re-read before
starting each phase.

## Project

A browser flight simulator portfolio, pilot POV, four helipads, five keys, locked
60fps. See `@docs/IDEA.md` for the concept and `@docs/PRD.md` for requirements.

## The three rules that matter most

### 1. Never allocate inside the frame loop

```ts
// WRONG — allocates 60 times a second, causes GC pauses, causes jitter
useFrame(() => {
  const dir = new THREE.Vector3(0, 0, 1);
  mesh.position.add(dir.multiplyScalar(speed));
});

// RIGHT — hoisted, reused
const _dir = new THREE.Vector3();
useFrame(() => {
  _dir.set(0, 0, 1).multiplyScalar(speed);
  mesh.position.add(_dir);
});
```

No `new`, no array literals, no `.map()`, no `.filter()`, no closures, no object
literals inside `useFrame` or anything it calls. Prefix hoisted scratch objects
with `_`.

### 2. Never call setState per frame

Flight values live in the mutable `flight` object in `sim/state.ts`. Read them with
refs and write directly to `object3D.position` / `.rotation`.

zustand is for **discrete** state only: phase, current pad, prompt text, radio
line, last score, quality tier. If a value changes more than a few times per session,
it does not belong in zustand.

### 3. Never invent content about the owner

No biography, no project descriptions, no dates, no place names, no personal facts.
Use the literal string `PLACEHOLDER` and leave a `TODO(content)` comment. The owner
fills these in during Phase 8.

This applies to ATC lines, chapter titles, pad names, and anything on the skip page.

## Architecture rules

- `src/sim/` imports **nothing** from React or Three. Pure TypeScript, unit-testable.
- `src/scene/` never calls `setState` and never allocates in the loop.
- `src/ui/` never reads `flight` on a per-frame basis.
- `src/content/` is typed data with zero logic.
- Physics runs on the fixed 60Hz accumulator in `sim/loop.ts`. Nothing else steps time.
- Instrument textures and any text rendered to a surface update at 10Hz, not 60Hz.

## Performance budget — hard ceilings, not targets

| Metric | Ceiling |
|---|---|
| Draw calls | 100 |
| Visible triangles | 150k |
| GPU memory | 150MB |
| Total download | 40MB |
| Realtime shadow-casting lights | 0 |
| Allocations in frame loop | 0 |

If a change pushes any of these over, the change does not land. Merge, instance, bake,
or cut something first. Check `r3f-perf` after every visual change.

## Things you must not add

- A physics engine (cannon, rapier, ammo). The flight model is seven constants.
- Realtime shadows. Bake lightmaps instead.
- SSAO, SSR, or depth of field. Bloom + LUT + vignette + grain only.
- A fifth helipad, taxi navigation, ATC vectoring, or a second aircraft type.
- A CMS, accounts, auth, or comments. One exception, by the owner (2026-12-27): the content panel in
  `admin/`, which runs on the owner's laptop only, behind a password, and is in no build.
- Chorded keyboard shortcuts. One context key, one action.
- `localStorage`-free assumptions — the logbook uses it, but everything must work
  when it's unavailable.

## Workflow

1. Work **one phase at a time** from `@docs/IMPLEMENTATION.md`.
2. Do not start phase N+1 until phase N's exit criterion passes.
3. Update `docs/PROGRESS.md` after every meaningful change.
4. After each phase, report: what was built, current draw calls / triangles / fps,
   and anything that pushed against a budget ceiling.
5. If a decision isn't covered by the docs, **ask**. Do not guess on architecture.
6. If you think a doc is wrong, say so and explain why. Do not silently deviate.

## Phase 1 is special

Phase 1 is a grey box. Do not add textures, models, sky, post-processing, or any art
during Phase 1. The only goal is that flying *feels* good with zero visual polish.

If you find yourself wanting to make it look better, that's the signal you're avoiding
the hard problem. Everything after Phase 1 is decoration on top of a feel that is
either right or isn't.

## Code style

- TypeScript strict mode on
- Named exports, no default exports except React components
- Constants in `SCREAMING_SNAKE`, hoisted scratch objects prefixed `_`
- Comments explain *why*, not *what* — especially for tuning constants
- Every magic number in `sim/` gets a unit comment (`// m/s`, `// rad/s`)
- No `any`. Use `unknown` and narrow.

## Testing

- `vitest` on everything in `sim/` — pure functions, easy to test
- No component tests for scene code; visual and perf verification instead
- Manual check before each phase exit: full flight on the worst available laptop

## When something is slow

Diagnose in this order — the answer is nearly always in the first three:

1. Allocations in the frame loop (Chrome DevTools → Performance → Memory sawtooth)
2. A `setState` firing per frame (React DevTools profiler)
3. Draw call count (`r3f-perf`)
4. Shader compile hitch (should be impossible after Phase 4 — if it happens,
   something is being created after boot)
5. Texture memory / DPR

Do not add optimisation layers before finding the actual cause.
