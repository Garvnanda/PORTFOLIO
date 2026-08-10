# PROGRESS

Derived from `IMPLEMENTATION.md`. Update after every meaningful change.
A phase is done only when its exit criterion passes.

**Current phase:** Phase 0 — Scaffold (built, awaiting owner's 60fps confirmation)

---

## Phase 0 — Scaffold

- [x] Vite + React + TS project created
- [x] All dependencies from `TECHNICAL.md` installed, `three` version pinned
- [x] Folder structure created exactly as in `ARCHITECTURE.md`
- [x] `<Canvas>` rendering an empty scene with a grid helper
- [x] `r3f-perf` overlay visible and staying visible for the rest of the project
- [x] `leva` dev panel wired up
- [x] `docs/PROGRESS.md` created from this file
- [x] ESLint rule or documented convention banning `new` inside `useFrame`
      — implemented as `scripts/check-boundaries.mjs` (oxlint ships no
      `no-restricted-syntax`); also blocks React/Three imports in `sim/`

**Exit:** empty scene renders at 60fps with the perf overlay showing draw calls.
- [ ] Exit criterion passed — grid, overlay and panel confirmed rendering by
      screenshot; the 60fps reading needs a human with the tab in the foreground,
      because R3F does not start its loop in a backgrounded tab

### Deviations from the docs, for the record

- `three` pinned to `0.182.0`, not a version named in the docs.
  `@react-three/postprocessing@3` peer-requires `>= 0.182.0`.
- Vite's React-TS template now ships **oxlint**, not ESLint. Kept oxlint and
  wrote the two architectural rules as an AST script instead of adding ESLint
  plus typescript-eslint for two rules.
- `"strict": true` added to `tsconfig.app.json` — the template omits it and
  `CLAUDE.md` requires it.
- `r3f-perf` pulls its own nested `@react-three/drei@9` (peer `react@18`).
  Install warns; renders fine. Revisit if it breaks at Phase 3.

---

## Phase 1 — Feel

- [ ] `sim/state.ts` — the mutable `flight` object
- [ ] `sim/flightModel.ts` — `stepFlight`, `damp`, `TUNING`
- [ ] `sim/loop.ts` — fixed timestep accumulator with delta clamping
- [ ] `sim/input.ts` — W/S, A/D, Shift/Ctrl, blur handler
- [ ] Flat ground plane, white runway box, plain gradient sky
- [ ] `CameraRig` at seat position with damping, roll lean, FOV response
- [ ] Ground contact detection logging `fpm` and `centreline` to console
- [ ] `leva` sliders bound to all seven tuning constants
- [ ] Render interpolation using the returned alpha
- [ ] Two full days of flying it and moving sliders

**Exit:** fly a descent, hold it steady without fighting, land on the rectangle.
Feels good with zero art. Constants hard-coded, panel still available.
- [ ] Exit criterion passed

---

## Phase 2 — Vertical slice

- [ ] `sim/corridor.ts` — invisible approach cone
- [ ] `scene/Chevrons.tsx` — instanced guidance markers, static positions, colour changes with corridor state
- [ ] TARGET marker showing next altitude
- [ ] `sim/grading.ts` — score, bands, ATC verdict lines
- [ ] Context action system + `SPACE — X` prompt in the HUD
- [ ] Gear up/down state and animation hook
- [ ] `R` rewind to 2km from threshold
- [ ] `store/useGame.ts` phase machine: boot → briefing → flying → landed → chapter
- [ ] `content/chapters.ts` with four PLACEHOLDER chapters
- [ ] `ui/Chapter.tsx` on the FMS via `<Html transform occlude>`
- [ ] GSAP camera tween into and out of the reading view
- [ ] Minimal HUD: speed, altitude, vertical speed

**Exit:** a stranger flies the approach, lands, and reads a placeholder chapter with
no instructions. Full loop, no art.
- [ ] Exit criterion passed

---

## Phase 3 — Art direction

- [ ] Cockpit interior model sourced, decimated, Draco+KTX2 processed
- [ ] Lightmaps baked in Blender for cockpit and terrain
- [ ] Modular terrain kit built (~6 building shapes, chunks, trees, runway pieces)
- [ ] All repeated geometry converted to `InstancedMesh`
- [ ] Texture atlases: one world, one cockpit
- [ ] Sky: gradient or HDRI + cloud planes
- [ ] Fog tuned to hide the draw-distance cut
- [ ] Post stack: half-res bloom, LUT grade, vignette, grain
- [ ] DPR capped at 1.5
- [ ] Budget audit against `TECHNICAL.md` ceilings

**Exit:** airport 1 looks genuinely good; ≤100 draw calls, ≤150k triangles, locked 60fps.
- [ ] Exit criterion passed

---

## Phase 4 — Shippable (SACRED)

- [ ] `ui/Boot.tsx` — cold and dark cockpit, battery switch, progressive avionics
- [ ] Full asset preload during boot
- [ ] `renderer.compileAsync` + 1×1 warm-up render of every material
- [ ] Object pool warm-up
- [ ] Howler decode-all
- [ ] Skip control, permanently visible, understated
- [ ] Static portfolio route — code-split, zero Three imports, <1s load
- [ ] Skip page keyboard navigable and screen-reader usable
- [ ] Mobile detection → separate on-rails build (look around, auto-flight)
- [ ] Deploy to Vercel/Netlify with immutable asset headers
- [ ] Adaptive quality tiering from first-3s frame time

**Exit:** deployed at a real URL. Boot under 20s. Zero hitches after boot. Skip page
and mobile build both work.
- [ ] Exit criterion passed

---

## Phase 5 — The remaining three airports

- [ ] Airport 2: golden hour, light haze, amber palette
- [ ] Airport 3: dusk, fog, cool blue, reduced visibility
- [ ] Airport 4: night, crosswind, runway lighting, hardest approach
- [ ] Wind constant per airport feeding the corridor and flight model
- [ ] Departure board UI for selecting the next destination
- [ ] Cruise segment that streams the next airport in the background
- [ ] Per-airport lightmap bakes

**Exit:** all four fly end to end in one session with no load hitch between them.
- [ ] Exit criterion passed

---

## Phase 6 — Sound and polish

- [ ] Engine loop with throttle-driven `rate()`
- [ ] Wind loop with airspeed-driven volume
- [ ] Gear thunk, flap whir, tyre squeal scaled by sink rate
- [ ] Altitude callouts: five hundred / one hundred / minimums / retard
- [ ] ATC lines per airport, dry and professional, radio-EQ filtered
- [ ] Two seconds of deliberate silence at touchdown
- [ ] Mouse look inside the cockpit with clamps and auto-recentre
- [ ] Local logbook: flights, best score per airport, stamps
- [ ] Overhead panel settings: quality override, HUD toggle, subtitles
- [ ] Weather selectable before an approach
- [ ] Easter eggs (owner's choice)

**Exit:** eyes closed, the audio alone tells you what the aircraft is doing.
- [ ] Exit criterion passed

---

## Phase 7 — Optional backend

- [ ] `POST /api/flights` with `zod` validation and rate limiting
- [ ] `GET /api/logbook` returning top scores and aggregates
- [ ] Single `flights` table
- [ ] Client fires and forgets — never awaited in the render path
- [ ] Static fallback for every consumer
- [ ] Global logbook displayed on the FMS

**Exit:** kill the API in production and the site is unaffected.
- [ ] Exit criterion passed

---

## Phase 8 — Content (owner's work, not the agent's)

- [ ] Chapter organisation decided (chronological vs thematic)
- [ ] Four airports named (mix of real and invented)
- [ ] Real chapter copy replacing every PLACEHOLDER
- [ ] Project blocks written
- [ ] Personal images for the out-the-window blocks
- [ ] ATC lines written per airport
- [ ] Skip page content written

**Exit:** no `TODO(content)` markers remain in the repo.
- [ ] Exit criterion passed

---

## Change log

- 2026-08-10 — Docs read, `PROGRESS.md` created. No code written yet.
- 2026-08-10 — Phase 0 built: Vite scaffold, deps installed, folder structure,
  grey canvas with grid, `r3f-perf` overlay, `leva` panel, boundary check script.
  `npm run lint`, `npm run check` and `npm run build` all pass.
