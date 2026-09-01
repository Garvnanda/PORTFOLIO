# IMPLEMENTATION

Eight phases. Each has an exit criterion. **Do not start a phase until the previous
one's exit criterion passes.** Do not reorder — the order encodes risk, not convenience.

---

## Phase 0 — Scaffold

Get a canvas on screen with instrumentation, and nothing else.

- [ ] Vite + React + TS project created
- [ ] All dependencies from `TECHNICAL.md` installed, `three` version pinned
- [ ] Folder structure created exactly as in `ARCHITECTURE.md`
- [ ] `<Canvas>` rendering an empty scene with a grid helper
- [ ] `r3f-perf` overlay visible and staying visible for the rest of the project
- [ ] `leva` dev panel wired up
- [ ] `docs/PROGRESS.md` created from this file
- [ ] ESLint rule or documented convention banning `new` inside `useFrame`

**Exit:** empty scene renders at 60fps with the perf overlay showing draw calls.

---

## Phase 1 — Feel (the phase that decides the project)

A grey box you can fly toward a white rectangle. No textures. No art. Nothing pretty.

- [ ] `sim/state.ts` — the mutable `flight` object
- [ ] `sim/flightModel.ts` — `stepFlight`, `damp`, `TUNING`
- [ ] `sim/loop.ts` — fixed timestep accumulator with delta clamping
- [ ] `sim/input.ts` — W/S, A/D, Shift/Ctrl, blur handler
- [ ] Flat ground plane, white landing-target box, plain gradient sky
- [ ] `CameraRig` at seat position with damping, roll lean, FOV response
- [ ] Ground contact detection logging `fpm` and `centreline` to console
- [ ] `leva` sliders bound to all seven tuning constants
- [ ] Render interpolation using the returned alpha

**Then: two full days of flying it and moving sliders. This is not optional and it is
not procrastination — it is the project.**

**Exit:** you can fly a descent, hold it steady without fighting, and land on the
rectangle. It *feels* good with zero art. Constants hard-coded, panel still available.

---

## Phase 2 — Vertical slice

Everything working end to end, still ugly.

- [ ] `sim/corridor.ts` — invisible approach cone (becomes the pad funnel in Phase 3)
- [ ] `scene/Chevrons.tsx` — instanced guidance markers, static positions,
      colour changes with corridor state
- [ ] TARGET marker showing next altitude
- [ ] `sim/grading.ts` — score, bands, ATC verdict lines
- [ ] Context action system + `SPACE — X` prompt in the HUD
- [ ] Gear up/down state and animation hook (removed by the helicopter pivot)
- [ ] `R` rewind to 2km out
- [ ] `store/useGame.ts` phase machine: boot → briefing → flying → landed → chapter
- [ ] `content/chapters.ts` with four PLACEHOLDER chapters
- [ ] `ui/Chapter.tsx` on the FMS via `<Html transform occlude>`
- [ ] GSAP camera tween into and out of the reading view
- [ ] Minimal HUD: speed, altitude, vertical speed

**Exit:** the full loop runs end to end, and a cold run reads clean on the three
discoverability counters in `ui/coldRun.ts` (`window.__coldRun()`):

| Counter | Passes at |
|---|---|
| `msToFirstInput` | < 8000 — the briefing prompt is doing its job |
| `rewinds / touchdowns` | ≤ 1.0 — the first approach is reachable without a retry |
| `strayKeys` | short list, no repeats — the interface is not inviting guesses |

**The stranger test moves to Phase 4**, not because it doesn't matter but because
it can't be run here. It needs a URL to share, and Phase 4 is where the URL
exists. A ship checkpoint nobody outside the project has ever tried is not a
ship checkpoint.

---

## Phase 3 — Art direction

The phase where it stops looking like homework.

**The aircraft is a helicopter and the airports are helipads** (owner's call,
2026-08-15). Both models are in and rendering; see `PROGRESS.md`, "Decision:
the helicopter pivot". That adds one block of work to this phase which the
original plan never had, and it comes first because everything else in the
project sits on top of it:

- [x] Aircraft and pad sourced, processed (`scripts/build-models.mjs`), rendering
- [x] Rotor driven from code; asset viewer at `?demo=heli`; CC-BY credits on page
- [x] **`sim/` rewritten from fixed-wing to rotary** — `flightModel`, `corridor`
      → `approach.ts`, `grading`, `runway` → `pad.ts`, `context` loses the gear
      prompts, and the tests that go with them. See `TECHNICAL.md`
- [x] The helipad is the landing site in the sim, not a white rectangle —
      `World.tsx` renders `helipad.glb` and `pad.ts` is measured off it
- [ ] **Re-tune the feel and re-run the Phase 1 exit criterion against it.**
      Owner's job, and it cannot be delegated: an integration test proves the
      approach is *landable*, not that it is *good*. **A helicopter that flies
      badly is worse than an airliner that flies well** — if the rotary feel
      cannot be made good, that is the moment to say so
- [x] Cockpit camera placed in the seat (`SEAT` in `scene/views.ts`)
- [x] Three camera views + the switcher (1st person / helicopter's POV / 3rd
      person) and drag-to-look — pulled forward from Phase 6
- [x] Triangles under 150k — cut unseen geometry: pad's safety net (46,845
      tri, always rendered) and both crew figures (85,964 tri) hidden. Worst
      view now 126,215. See PROGRESS.md. **Download budget not re-measured**
      — hiding a mesh doesn't shrink the `.glb`, that ceiling is untouched
- [ ] ~~Cockpit interior model sourced, decimated, Draco+KTX2 processed~~ — done
      by the pivot above
- [ ] ~~Cockpit materials — CC0 textures~~ — n/a, superseded by the pivot
      (EC135 ships its own PBR materials). Owner's call, 2026-09-01
- [ ] Lightmaps baked in Blender for cockpit and terrain — no Blender in this
      loop; the PMREM stand-in (`CabinEnvironment.tsx`) stays. Owner's call,
      2026-09-01
- [x] Modular terrain kit built (~6 building shapes, chunks, trees, pad
      surrounds) — code-built primitives, `scene/terrainParts.ts` +
      `scene/Terrain.tsx`. See PROGRESS.md
- [x] Repeated geometry (trees) converted to `InstancedMesh`. Buildings and
      pad-edge fixtures are merged instead — see PROGRESS.md for why
- [ ] Texture atlases: one world, one cockpit — still n/a, nothing in the
      scene carries a texture to atlas yet
- [x] Sky: gradient, no cloud planes — `scene/Sky.tsx`. See PROGRESS.md for why
      clouds were skipped
- [x] Fog tuned to hide the draw-distance cut — colour now sourced from
      `Sky.tsx`'s own horizon constant so the two cannot drift apart
- [x] Post stack: half-res bloom, vignette, grain — `scene/Effects.tsx`. LUT
      grade **approximated** (`BrightnessContrast` + `HueSaturation`), no LUT
      texture asset available. See PROGRESS.md
- [x] DPR capped at 1.5 — `MAX_DPR` in `App.tsx`, already in since Phase 3 started
- [x] Budget audit against `TECHNICAL.md` ceilings, re-measured after the
      terrain kit landed — ~126k-136k triangles, 34-41 draw calls across all
      three views (was 121k/127k/59k, 24-27 draw calls). Terrain added
      ~10-16k triangles and ~7-10 draw calls. Still under the 150k / 100
      ceilings, with 14-24k triangles and 60+ draw calls of margin left

**Exit:** pad 1 looks genuinely good, the helicopter feels good to fly and land,
and the perf overlay reads ≤100 draw calls, ≤150k triangles, locked 60fps.

---

## Phase 4 — Shippable (SACRED — do not skip to Phase 5)

From the end of this phase, the site could go live at any moment.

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
- [ ] **The stranger test** (moved from Phase 2) — three people who have never
      seen it get the URL and no instructions. They fly, land, read a chapter.

**Exit:** deployed at a real URL. Boot completes in under 20s. Zero hitches after boot.
Skip page and mobile build both work. Three strangers completed the loop unaided.
**This is the anti-abandonment checkpoint.**

---

## Phase 5 — The remaining three helipads

Re-dressings, not new builds.

- [ ] Pad 2: golden hour, light haze, amber palette
- [ ] Pad 3: dusk, fog, cool blue, reduced visibility
- [ ] Pad 4: night, crosswind, pad lighting, hardest approach
- [ ] Wind constant per pad feeding the approach funnel and flight model
- [ ] Departure board UI for selecting the next destination
- [ ] Cruise segment that streams the next pad in the background
- [ ] Per-pad lightmap bakes

**Exit:** all four fly end to end in one session with no load hitch between them.

---

## Phase 6 — Sound and polish

- [ ] Rotor loop with collective-driven `rate()`
- [ ] Wind loop with airspeed-driven volume
- [ ] Blade slap on descent, skid contact scaled by sink rate
- [ ] Altitude callouts: five hundred / one hundred / fifty / over the pad
- [ ] ATC lines per pad, dry and professional, radio-EQ filtered
- [ ] Two seconds of deliberate silence at touchdown
- [ ] Mouse look inside the cockpit with clamps and auto-recentre
- [ ] Local logbook: flights, best score per pad, stamps
- [ ] Overhead panel settings: quality override, HUD toggle, subtitles
- [ ] Weather selectable before an approach
- [ ] Easter eggs (owner's choice — the seatbelt sign that does nothing)

**Exit:** eyes closed, the audio alone tells you what the aircraft is doing.

---

## Phase 7 — Optional backend

Only if the owner wants it. The site must work identically without it.

- [ ] `POST /api/flights` with `zod` validation and rate limiting
- [ ] `GET /api/logbook` returning top scores and aggregates
- [ ] Single `flights` table
- [ ] Client fires and forgets — never awaited in the render path
- [ ] Static fallback for every consumer
- [ ] Global logbook displayed on the FMS

**Exit:** kill the API in production and the site is unaffected.

---

## Phase 8 — Content

Owner's work, not the agent's.

- [ ] Chapter organisation decided (chronological vs thematic)
- [ ] Four helipads named (mix of real and invented)
- [ ] Real chapter copy replacing every PLACEHOLDER
- [ ] Project blocks written
- [ ] Personal images for the out-the-window blocks
- [ ] ATC lines written per pad
- [ ] Skip page content written

**Exit:** no `TODO(content)` markers remain in the repo.

---

## Anti-patterns to watch for in your own work

| Symptom | What it means |
|---|---|
| Adding textures during Phase 1 | Avoiding the hard problem. The feel is the project. |
| `useState` inside a flight component | Architecture violation. Will cost the framerate. |
| Starting Phase 5 before Phase 4 ships | The classic route to a beautiful 70%-built thing that never launches. |
| Draw calls creeping past 100 | Stop and merge/instance before adding anything else. |
| Writing biography content | Not your job. `PLACEHOLDER` + `TODO(content)`. |
| Adding a fifth helipad, taxi, or ATC vectoring | Scope creep. Each is a month. |
