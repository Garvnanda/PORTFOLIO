# PROGRESS

Derived from `IMPLEMENTATION.md`. Update after every meaningful change.
A phase is done only when its exit criterion passes.

**Current phase:** Phase 2 built, awaiting the stranger test. Phase 3 after that.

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

- [x] `sim/state.ts` — the mutable `flight` object
- [x] `sim/flightModel.ts` — `stepFlight`, `damp`, `TUNING`
- [x] `sim/loop.ts` — fixed timestep accumulator with delta clamping
- [x] `sim/input.ts` — W/S, A/D, Shift/Ctrl, blur handler
- [x] Flat ground plane, white runway box, plain gradient sky
- [x] `CameraRig` at seat position with damping, roll lean, FOV response
- [x] Ground contact detection logging `fpm` and `centreline` to console
- [x] ~~`leva` sliders bound to all seven tuning constants~~ — superseded, see below
- [x] Render interpolation using the returned alpha
- [x] ~~Two full days of flying it and moving sliders~~ — superseded, see below

**Exit:** fly a descent, hold it steady without fighting, land on the rectangle.
Feels good with zero art. Constants hard-coded, panel still available.
- [x] Exit criterion passed — owner flew it and confirmed it feels good.

Also added: `sim/runway.ts` (runway geometry and the axis convention every other
sim module depends on), `sim/ground.ts` (touchdown detection), `sim/presets.ts`
(player-facing flight settings), 23 vitest tests.

### Decision: the constants are a player setting, not a tuning target

**Owner's call, 2026-08-11.** IMPLEMENTATION.md's Phase 1 assumes the seven
constants get tuned once and hard-coded ("hard-code the winning values and delete
the panel"). They are not being hard-coded, because how twitchy the controls
should be and how fast the approach runs are *preferences* — they differ per
player, and one person's tuned values are wrong for everyone else.

Instead: sensible defaults ship, and the player adjusts two settings.

| Setting | Drives | Options |
|---|---|---|
| sensitivity | `PITCH_RATE`, `ROLL_RATE`, `TURN_GAIN` | low / medium / high |
| speed | `MIN_SPEED`, `MAX_SPEED` | low / medium / high |

Speed bands: low 40–70, medium 55–90, high 90–150 m/s. High sits well past a
real airliner's approach speed on purpose — the owner flew it and 70–115 still
read as slow, because a grey box gives the eye nothing to measure against.
Worth re-checking once Phase 3 puts real terrain outside the window.

Three named options, never a slider and never a raw number — a visitor cannot
form an opinion about `CLIMB_GAIN` before they have flown, and being asked to is
how a portfolio loses someone in the first ten seconds.

`CLIMB_GAIN` and `THROTTLE_K` stay fixed. They set the aircraft's character
rather than the player's comfort.

Values live in `sim/presets.ts`; medium is the default and matches the constants
declared in `flightModel.ts` (a test enforces that, so they cannot drift apart).
**Phase 6 owes this the real settings UI on the overhead panel, plus persistence.**
Until then only the dev panel switches between them.

Measured: **3 draw calls, 4 triangles, 2 shaders**, 109fps windowed. Nothing is
near a ceiling — the budget only starts mattering at Phase 3.

### Deviations from the docs, for the record

- **`TURN_GAIN` sign flipped.** TECHNICAL.md has `f.heading += f.roll * TURN_GAIN`.
  With its own integration (`pos.x += sin(heading)`) a positive heading moves
  toward +X, and in a right-handed world facing +Z the pilot's right is -X — so
  as written, banking right turns left. Changed to `-=`. Two unit tests pin the
  direction so it cannot silently flip back.
- **`PITCH_RATE` / `ROLL_RATE` are now actually used.** TECHNICAL.md lists them
  among the seven but `stepFlight` ignores them in favour of hardcoded damping
  rates of 3.0 and 4.0. They are now the damping rate divided by the attitude
  limit, which makes the documented unit ("rad/s at full input") true.
- **Camera inherits full bank, not 0.15 of it.** TECHNICAL.md's `-flight.roll * 0.15`
  leaves the horizon nearly level in a 34° turn. Exposed as `ROLL_VIEW_GAIN` in
  `CameraRig.tsx`, currently 1.0. Revisit once there is a cockpit frame in Phase 3.
- **`R` rewind landed early** (it is a Phase 2 line item). Phase 1 is two days of
  repeated approaches and is impractical without a reset. Nothing else from
  Phase 2 came with it.

---

## Phase 2 — Vertical slice

- [x] `sim/corridor.ts` — invisible approach cone
- [x] `scene/Chevrons.tsx` — instanced guidance markers, static positions, colour changes with corridor state
- [x] TARGET marker showing next altitude
- [x] `sim/grading.ts` — score, bands, ATC verdict lines
- [x] Context action system + `SPACE — X` prompt in the HUD
- [x] Gear up/down state and animation hook
- [x] `R` rewind to 2km from threshold
- [x] `store/useGame.ts` phase machine: briefing → flying → landed → chapter
      (`boot` arrives with `ui/Boot.tsx` in Phase 4)
- [x] `content/chapters.ts` with four PLACEHOLDER chapters
- [x] `ui/Chapter.tsx` on the FMS via `<Html transform occlude>`
- [x] GSAP camera tween into and out of the reading view
- [x] Minimal HUD: speed, altitude, vertical speed

**Exit:** a stranger flies the approach, lands, and reads a placeholder chapter with
no instructions. Full loop, no art.
- [ ] Exit criterion passed — the loop was driven end to end in the browser and
      every stage works. Whether a *stranger* can do it without instructions
      still needs an actual stranger.

49 tests across `flightModel`, `loop`, `presets`, `corridor`, `grading`, `context`.
Measured in browser: **7 draw calls, 310 triangles, 82-96fps**.

### Fixed during browser verification

Five bugs that only showed up on screen — none of them catchable by a unit test:

1. **The briefing never placed the camera.** `applyTransforms` sat inside the
   `phase !== 'briefing'` guard, so before START the camera was at the renderer's
   default origin, at ground level, facing backwards.
2. **The chevron ladder spans the aircraft's start point**, so the nearest gates
   were metres from the eye and filled the screen with green walls. Gates outside
   a 350m-4500m window ahead are now scaled to nothing, fading in rather than
   popping.
3. **`<Html distanceFactor>` sizes DOM independently of the mesh it is anchored
   to**, rendering the chapter as a black slab several times the panel's width.
   Replaced with an explicit scale, calibrated by measurement — drei's transform
   mode applies its own pixel-to-world ratio (~32) on top of `scale`.
   **Recheck `DREI_TRANSFORM_RATIO` in `Fms.tsx` if drei is upgraded.**
4. **The TARGET marker was invisible for the entire approach.** A `ringGeometry`
   faces +Z, the approach comes from -Z, and the default `FrontSide` material
   culled it. Now `DoubleSide`.
5. **The perf overlay sat exactly on top of the HUD readout.** Moved to
   bottom-left.

Also: the HUD now fades out during the chapter — instruments have no business in
the reading view.

### Known, not yet addressed

- Chevrons rewrite their instance matrices every frame (24 writes plus a buffer
  upload). Cost is visible but small: CPU went from ~2.7ms to ~4.3ms. Fine at 7
  draw calls; revisit if Phase 3 leaves no headroom.
- The reading view inherits the panel's tilt, so the horizon sits skewed behind
  the chapter. Reads as deliberate for now; worth a look once there is a cockpit.

### Deviations from the docs, for the record

- **The corridor is asymmetric.** TECHNICAL.md's cone is symmetric about the
  glideslope, which makes the "too low" correction unreachable: the vertical
  slack (30-430m) is wider than the glideslope's own height (0-314m) at every
  distance, so nothing catches an undershoot. Below-slope slack is now
  proportional to the slope height. A unit test covers the case that failed.
- **`GEAR UP` is gated on climbing.** TECHNICAL.md offers it on altitude alone,
  so descending through 800m the prompt asks for gear down and then instantly
  asks to raise it again.
- **`REWIND_DISTANCE` is 2km** per IMPLEMENTATION.md, but the *first* approach
  starts at 5km (`START_DISTANCE`) to leave room to settle in.
- Camera ownership during the chapter tween is tracked by a flag in
  `ChapterCamera.tsx`, not by the phase — the journey back to the seat outlives
  the `chapter` phase, and without it CameraRig fights the tween.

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
- [ ] Overhead panel: flight sensitivity and speed (low/med/high), persisted —
      presets already exist in `sim/presets.ts`, this is the UI and the storage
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
- 2026-08-10 — Phase 1 built: full sim layer (`state`, `flightModel`, `loop`,
  `input`, `ground`, `runway`), `CameraRig` with alpha interpolation, grey-box
  world, leva sliders on all seven constants. 18 tests pass. 3 draw calls.
- 2026-08-11 — Owner flew it: feel confirmed. Sliders replaced with two
  low/med/high presets in `sim/presets.ts`; constants deliberately not
  hard-coded. Phase 1 closed. 23 tests pass.
- 2026-08-11 — Phase 2 built: corridor, grading, context action, phase machine,
  chevrons, TARGET marker, HUD, FMS chapters, GSAP reading view. 49 tests pass.
  Corridor bug found and fixed by test: undershoot was uncatchable.
- 2026-08-11 — Full loop driven end to end in the browser. Five rendering bugs
  found and fixed (see Phase 2 notes). 7 draw calls, 310 triangles, 82-96fps.
