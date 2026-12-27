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
- [x] `r3f-perf` overlay, at `/?perf` since 2026-12-26 (the owner wants it off otherwise)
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
- [x] ~~GSAP camera tween into and out of the reading view~~: a page stands beside its place, and the
      picture slides over (`PROGRESS.md`, 2026-12-25)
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

**Superseded 2026-12-25: every model is now generated in code.** Items below that name
downloaded models, `build-models.mjs`, `?demo=heli` or credits are history.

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
- [x] Modular terrain kit built — CC0 Kenney models (6 buildings, ~50 trees)
      plus a code-built fence/lamp ring, `scene/terrainParts.ts` +
      `scene/Terrain.tsx`. See PROGRESS.md, "The terrain kit, take two"
- [x] Repeated geometry (trees) converted to per-type `InstancedMesh`.
      Buildings stay individual so they keep per-object frustum culling — see
      PROGRESS.md for why
- [ ] Texture atlases: one world, one cockpit — still n/a, nothing in the
      scene carries a texture to atlas yet
- [x] Sky: gradient, no cloud planes — `scene/Sky.tsx`. See PROGRESS.md for why
      clouds were skipped
- [x] Fog tuned to hide the draw-distance cut — colour now sourced from
      `Sky.tsx`'s own horizon constant so the two cannot drift apart
- [x] Post stack: half-res bloom, vignette, grain — `scene/Effects.tsx`. LUT
      grade **approximated** (a film curve + `HueSaturation`), no LUT
      texture asset available. See PROGRESS.md
- [x] DPR capped at 1.5 — `MAX_DPR` in `App.tsx`, already in since Phase 3 started
- [x] Budget audit against `TECHNICAL.md` ceilings, re-measured live after
      terrain v2 (2026-09-16) — 79k-147.5k triangles, 28-60 draw calls across
      all three views. **Worst case is 3rd person near the pad at 147,511 /
      150,000 — 1.7% headroom.** Anything added to pad 1's scene needs a cut
      elsewhere first

**Exit:** pad 1 looks genuinely good, the helicopter feels good to fly and land,
and the perf overlay reads ≤100 draw calls, ≤150k triangles, locked 60fps.

---

## Phase 4 — Shippable (SACRED — do not skip to Phase 5)

From the end of this phase, the site could go live at any moment.

- [x] `ui/Boot.tsx` — cold and dark cockpit, battery switch, progressive avionics
- [x] Full asset preload during boot
- [x] `renderer.compileAsync` + 1×1 warm-up render of every material
- [x] Object pool warm-up
- [x] A loader, and everything gone through once behind it
- [x] Howler decode-all
- [x] Skip control, permanently visible, understated
- [x] Static portfolio route — code-split, zero Three imports, <1s load
- [x] Skip page keyboard navigable and screen-reader usable
- [x] Mobile detection → separate on-rails build (look around, auto-flight)
- [x] Deploy to Vercel. Without the immutable asset headers: see `TECHNICAL.md`, "Hosting"
- [x] Adaptive quality tiering, settled behind the loader
- [ ] **The stranger test** (moved from Phase 2) — three people who have never
      seen it get the URL and no instructions. They fly, land, read a chapter.

**Exit:** deployed at a real URL. Boot completes in under 20s. Zero hitches after boot.
Skip page and mobile build both work. Three strangers completed the loop unaided.
**This is the anti-abandonment checkpoint.**

---

## Phase 5 — The remaining three helipads

**Replaced on 2026-12-25 by one city with four places to land in it** (owner's call; `ARCHITECTURE.md`,
"One city, four places"). The ticks below are for what was built first; the four looks became a sky
anybody can change, and the board and the cruise are gone.

- [x] Pad 2: golden hour, light haze, amber palette (all four pads went dark on 2026-12-25, see `PROGRESS.md`)
- [x] Pad 3: dusk, fog, cool blue, reduced visibility
- [x] Pad 4: night, crosswind, pad lighting, hardest approach
- [x] Wind constant per pad feeding the approach funnel and flight model
- [x] Departure board UI for selecting the next destination
- [x] Cruise segment between pads — nothing to stream, see PROGRESS.md 2026-12-24
- [x] ~~Per-pad lightmap bakes~~ — the one city's shade and daytime shadows are painted at start-up
- [x] One city: two islands, a roof and a park, and at each a terminal with a split-flap board of the content
- [x] Names over the city; the autopilot flies to the one that is clicked
- [x] Day, dusk, night; clear, haze, rain; live
- [x] Who flies, asked at the start; an instructor and rings on the way for whoever flies by hand; pads that
      can be seen from across town; a camera that cuts to whatever shows most (`PROGRESS.md`, 2026-12-25)
- [x] The start screen: a studio with the name, the helicopter and the projects; pages beside their places; one button that
      leads through all four
- [x] One palette for everything, taken from the start screen (`PROGRESS.md`, 2026-12-26)
- [x] The story, a pilot who tells it, a choice of view, free flight, arrows, and a way round the cockpit. The
      instructor and the rings are gone again (`PROGRESS.md`, 2026-12-26)

**Exit:** all four fly end to end in one session with no load hitch between them.

---

## Phase 6 — Sound and polish

- [x] Rotor loop with collective-driven `rate()`
- [x] Wind loop with airspeed-driven volume
- [x] Blade slap on descent, skid contact scaled by sink rate
- [x] Altitude callouts: five hundred / one hundred / fifty / over the pad
- [ ] ATC lines per pad, dry and professional, radio-EQ filtered — playback, captions
      and `scripts/build-voice.py` are done; the words are the owner's (Phase 8)
- [x] Two seconds of deliberate silence at touchdown
- [x] Mouse look inside the cockpit with clamps and auto-recentre
- [x] Local logbook: flights, best score per pad, stamps
- [x] Overhead panel settings: quality override, HUD toggle, subtitles
- [x] Weather selectable before an approach
- [x] Easter eggs (owner's choice — the seatbelt sign that does nothing)

**Exit:** eyes closed, the audio alone tells you what the aircraft is doing.

---

## Phase 7 — Optional backend

Only if the owner wants it. The site must work identically without it.

- [x] `POST /api/flights` with `zod` validation and rate limiting
- [x] `GET /api/logbook` returning top scores and aggregates
- [x] Single `flights` table
- [x] Client fires and forgets — never awaited in the render path
- [x] Static fallback for every consumer
- [x] Global logbook displayed on the FMS

**Exit:** kill the API in production and the site is unaffected.

---

## Phase 8 — Content

Owner's work, not the agent's.

- [x] Organisation decided: six sections by subject, not four chapters (2026-12-25)
- [x] ~~Four helipads named~~ — they are called what they hold: About, Projects, Achievements, Experience (Contact is with the last since 2026-12-26)
- [x] `SKY_AT` in `content/portfolio.ts`: LIVE is the sky over New Delhi
- [x] `content/portfolio.json`: profile, projects, skills, experience, education, contact, CV, from the owner's
      resume (2026-12-25)
- [ ] Pictures for the projects that have one, in `public/`
- [ ] ATC lines written per pad
- [x] Title and description, under `site` in the same file

**Exit:** no `TODO(content)` markers remain in the repo.

---

## Phase 9 — The panel

Asked for by the owner on 2026-12-27, who chose all of this: on the owner's laptop only, with a password; Save writes to the
laptop and the owner commits; dark, like a terminal, smooth but with little movement. The look and the flying do not change.

- [x] **1.** Everything about the owner, with a preview, order, hiding, pictures and the CV
- [x] **2.** Sections of the owner's own: a name and entries with title, place, date, text, link and picture, laid out like
      Education. For each, a choice: on the plain page only, or in the city as well, at the helipad with the least to read
- [ ] **3.** The pilot's lines, the hour and the view a visitor starts with, and the colours of `palette.ts`, with a way back to
      today's and a warning when text gets hard to read. The city itself keeps its colours

**Exit:** the owner changes the site without opening a code file.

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
