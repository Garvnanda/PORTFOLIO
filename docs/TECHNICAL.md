# TECHNICAL

## Stack

### Frontend core

```bash
npm create vite@latest flight-portfolio -- --template react-ts
cd flight-portfolio

# 3D
npm i three @react-three/fiber @react-three/drei @react-three/postprocessing

# state, motion, audio
npm i zustand howler

# dev
npm i -D @types/three r3f-perf vite-plugin-glsl
```

| Package | Why this one |
|---|---|
| `vite` | Fast HMR, good tree-shaking, first-class glTF/asset handling |
| `three` | The renderer. Pin the version — R3F is version-sensitive. |
| `@react-three/fiber` | React renderer for Three. Keeps scene graph declarative. |
| `@react-three/postprocessing` | Bloom / LUT / vignette / noise, all half-res capable |
| `zustand` | Discrete state outside React's render cycle. No context re-render storms. |
| `howler` | Audio with explicit decode control and `rate()` for engine pitch |
| `r3f-perf` | Live draw calls / triangles / GPU memory. In dev only, at `/?perf`; off otherwise. |

**Do not install a physics engine.** No cannon, no rapier. The flight model is
seven constants and some damping. A physics engine costs frames and control.

### Skip page / static portfolio

Same Vite app, separate route, zero WebGL imports. Code-split so the skip route
never pulls Three into its bundle:

```ts
const Sim = lazy(() => import('./scene/SimRoot'));
```

### Optional backend (Phase 7)

| Layer | Choice | Why |
|---|---|---|
| Runtime | Vercel Edge Functions or Cloudflare Workers | Zero cold start, free tier, colocated with the static host |
| Language | TypeScript | Shared types with the client |
| DB | Turso (libSQL) or Supabase Postgres | Free tier, single table, cheap reads |
| Validation | `zod` | Reject malformed telemetry at the edge |
| Rate limit | Upstash Redis or platform-native | Prevent score spam |

Single table:

```sql
CREATE TABLE flights (
  id INTEGER PRIMARY KEY,
  pad INTEGER NOT NULL,
  score INTEGER NOT NULL,
  fpm REAL NOT NULL,
  offset REAL NOT NULL,     -- m from the pad centre
  drift REAL,               -- m/s horizontal at touchdown
  duration_ms INTEGER,
  created_at INTEGER NOT NULL
);
```

No users, no auth, no PII. The client fires and forgets.

### Hosting

Vercel. Static output, Brotli, and no `Cache-Control` of our own. Vercel's default is
`max-age=0, must-revalidate`: a browser keeps every file and asks each time whether it is still good.

**Do not put `immutable` back on the built files.** Vercel puts the headers of `vercel.json` on a 404 as well.
Whoever opens the site in the moment of a deploy, and is told 404 for one file, then keeps that 404 for a year,
and no ordinary reload brings the file back. It happened on the first day, with the main stylesheet. The
built files are in `/static/` and not in `/assets/` for the same reason: nobody holds a 404 from there.

---

## Flight model

Seven tunable constants. Pure functions. No React.

**The aircraft is a helicopter** (owner's call, 2026-08-15 — see `PROGRESS.md`),
and as of 2026-08-17 `sim/` implements it. The fixed-wing model that shipped in
Phase 1 is gone, along with `runway.ts` and `corridor.ts`.

### The rotary model

Same shape as before: seven constants, damped, no physics engine. The five keys
do not change — only what they mean.

| Key | Fixed-wing meaning | Rotary meaning |
|---|---|---|
| W / S | Pitch | Cyclic fore/aft — nose down accelerates, nose up decelerates |
| A / D | Roll | Turn: a bank at speed, the pedals in a hover |
| E / Q (or Shift / Ctrl) | Throttle | Collective — climb and descend |

```ts
export const TUNING = {
  CYCLIC_RATE:    1.1,   // rad/s at full input — attitude response
  BANK_RATE:      1.6,   // rad/s
  TURN_GAIN:      1.35,  // rad/s of heading per rad of bank, once moving
  MAX_SPEED:      40,    // m/s — full nose-down settles here (78kt)
  DRAG_K:         0.7,   // 1/s — how quickly speed follows the cyclic
  COLLECTIVE_K:   8,     // m/s of vertical speed at full collective
  COLLECTIVE_LAG: 3.0,   // 1/s — rotor inertia, the beat before it climbs
};
```

Retuned on 2026-12-25, when the owner asked for better control by hand. It turns in 65 m at full speed
rather than 135, climbs in half the time, and stops twice as fast with S held as with it let go. What the
cyclic asks for is limited as an acceleration (`PUSH`, `COAST`, `FLARE`), or all of the push comes in the
first half second. Near the ground a cushion limits the sink rate, so Q can be held all the way down.

Four differences that matter, all of them consequences of the aircraft:

1. **Speed is not a lever, it is a result.** Nose attitude commands a speed and
   `DRAG_K` decides how fast it gets there, so releasing the cyclic brings the
   aircraft to a hover. There is no `MIN_SPEED` — a helicopter can sit still,
   and can back up, which is the whole point of the landing.
2. **Vertical speed is decoupled from attitude.** Collective drives it directly.
   This is the single biggest change in feel: on the old model the only way to
   arrest a descent was to raise the nose, which also killed the speed holding
   the aircraft up.
3. **A and D always turn it.** Above `TURN_SPEED` with a bank, in the hover nearly
   flat, with the pedals, and the two blend. Until 2026-12-25 they slid it sideways in
   the hover, as the real thing does: one key doing two things, and nobody could tell why.
   Lining up on a pad, which is what the slide was for, is `assist.ts` pulling to the middle.
4. **No stall, no gear.** The aircraft has skids, so `GEAR UP` / `GEAR DOWN` are
   gone from the context system and nothing has taken the slot.

**`ACCEL_GAIN` was dropped from the sketch above.** An acceleration gain and a
drag coefficient are the same equation as a damp toward a pitch-proportional
target — but written separately they set the top speed *implicitly*, at
`ACCEL_GAIN * MAX_CYCLIC / DRAG_K`, which then silently disagrees with the
`MAX_SPEED` sitting next to them. (With the numbers first sketched here it would
have been 22 m/s against a declared 55.) Written as a damp, `MAX_SPEED` means
what it says.

**Collective is spring-centred, not a lever.** A real collective holds where you
put it; this one returns to the hover when you let go. That is a deliberate
arcade choice and the reason is the keyboard: `inThrottle` is only ever -1, 0 or
1, so a lever would give three descent rates and no way to ask for a gentle one.
Spring-centred plus `COLLECTIVE_LAG` turns a short tap into a small vertical
speed, which is what makes the last few metres flyable. It also means releasing
everything holds the altitude, which is the forgiving default a stranger needs.

**Tuning is the job, not the maths.** Signs it's right: a hover holds without
constant correction; small cyclic inputs translate the aircraft rather than
swinging it; it settles when the controls are released instead of drifting away.

The constants are **not** hard-coded: the owner's Phase 1 call was that
sensitivity and speed are player preferences, so they ship as low/med/high
presets in `sim/presets.ts`. The rotary rewrite keeps that — sensitivity drives
the three rate constants, speed drives `MAX_SPEED` and `DRAG_K`.

---

## Fixed timestep loop

```ts
// sim/loop.ts
const STEP = 1 / 60;
let accumulator = 0;

export function advance(delta: number, step: (dt: number) => void): number {
  accumulator += Math.min(delta, 0.05);   // clamp: tab-away gives huge deltas
  while (accumulator >= STEP) {
    step(STEP);
    accumulator -= STEP;
  }
  return accumulator / STEP;               // alpha for render interpolation
}
```

Physics runs at exactly 60Hz regardless of display refresh. A 144Hz monitor and a
50fps laptop feel identical. This eliminates most micro-jitter on its own.

---

## Getting there

**By autopilot** (`sim/route.ts`): not a controller chasing a target, which overshoots and takes as long
as it takes, but one Bezier curve planned at the start and finished in a known number of seconds. It leaves
the way it is pointing and arrives along the heading of the pad, so that on the last stretch the pad is
ahead with the board behind it. Speed is a ramp up, a cruise and a ramp down; height is flown through in
the head first and raised, or the descent put off, until it clears every roof by 13 m. Attitude, instruments
and levers are worked back from the curve, banking in the turns. A unit test flies all twelve pairs of pads
and checks the distance to every roof, the jolts, and that it comes in forwards.

**By hand** nothing flies but the hands (owner's call, 2026-12-26: "the rings part is controlling my helicopter, it
shouldn't be like that"). There were rings of light along the curve, and help that held the line and the height to the
next one. Both are gone, and so is the instructor who named the key to press. `sim/assist.ts` keeps what stops a crash:
`helm`, before the flight model, lifts off to 14 m for whoever pressed Space, and turns to face the board over a deck,
but only while the lever is held down. `assist`, after it, looks three seconds ahead, climbs if a roof is in the way,
brakes if climbing will not be enough, and pushes back at the edge of town. With no key held it hovers where it is.
`flying.test.ts` has a beginner who holds one key at a time, a third of a second late, between all twelve pairs of pads,
and hands that touch nothing, which must end up where they began.

**The arrows** (`scene/Arrows.tsx`) are the only thing that says where to go: eight of them on a curve from the nose to
the pad, over whatever roofs are in between, and a beam that stands on the pad. One mesh, one draw call: the vertex
shader puts each arrow where a uniform says. They are kept low enough to stay in the window, and there are none in
"You fly, and explore", nor on autopilot.

`R` puts the aircraft in clear air in front of the place it is going to, for a landing by hand. It is
close on purpose: with no fail state anywhere, a retry should cost seconds.

---

## Input — five keys

```ts
// sim/input.ts
const keys = new Set<string>();
addEventListener('keydown', e => { keys.add(e.code); if (SIM_KEYS.has(e.code)) e.preventDefault(); });
addEventListener('keyup',   e => keys.delete(e.code));
addEventListener('blur',    () => keys.clear());   // prevents stuck keys on tab-away

export function readInput(f: Flight) {
  f.inPitch    = bit('KeyS','ArrowDown') - bit('KeyW','ArrowUp');
  f.inRoll     = bit('KeyD','ArrowRight') - bit('KeyA','ArrowLeft');
  f.inThrottle = bit('ShiftLeft', 'KeyE') - bit('ControlLeft', 'KeyQ');
}
```

The five keys survive the pivot unchanged; only their meaning moves, and
`sim/input.ts` needs no edit at all — `inPitch`, `inRoll` and `inThrottle` are
read as cyclic and collective instead.

**Context action**: one key that is always correct. `sim/context.ts` decides, in this order: read
what is kept here, go to the next place once it is read, open it from the air while being flown there,
be set down once over the pad, hand the controls back to the autopilot. The
prompt is shown only when there is one. Keys, the levers in the cockpit and the autopilot all write
the same four inputs, so the flight model cannot tell them apart.

**No chorded key combos.** Undiscoverable, awkward, and blocked by keyboard ghosting.

---

## Camera

`scene/cameras.ts` places it and `scene/CameraRig.tsx` runs the frame. Whoever picks a view keeps it.
It is asked for before the first flight, with a picture of each. "Let the camera choose", for whoever picks that, changes by itself (`direct`): by hand it is behind the
aircraft, coming round after it in a turn, climbing and tilting down as the pad comes near so that the H
is in the picture the whole way. On autopilot it is cut like a film: the take-off from a stand beside the
pad, from outside, from the seat, and the landing from beside the pad it is landing on. After a landing
by hand it goes back to the seat, in front of the board; after one by the autopilot it stands behind the
aircraft with the terminal beyond it. With reduced motion there are no cuts.

**The start screen** (`scene/stage.ts`, `Studio.tsx`, `ribbon.ts`) is drawn by the same renderer, with the same
aircraft, in front of a hidden city. The backdrop is one quad whose shader draws a lighter middle between two
round sides; the same shader once more, in front of everything and with the sides only, is the curtain into the
city. The words are flat meshes from outlines in `lettering.ts`, 1.2 m behind the aircraft's middle, which is what
puts the tail behind them. The name hangs halfway between the top of the window and the band, whose top is `RIBBON_TOP`
over the middle on average, and that holds in a window of any shape. The band of skills is one mesh of cards with one texture, in smaller letters than the card has room for; its corners are worked
out on the processor each frame, without allocating, so that a click finds the card that is seen. The lights are
the city's own, set differently: another number of lights would compile every material again.

With no city to draw there is time for every pixel: `boot` runs at the resolution of the best tier on any computer,
and goes to the measured one while the curtain is closed. A canvas that changes size is empty until it is drawn
to, so `QualityProbe.tsx` draws at once.

**The pilot** (`PILOT_GLSL` in `scene/aircraft.ts`) has no bones, and needs none. The hands go where the stick and the
collective go and take their arms along, by distance from the grip, and the head turns on the neck: into a turn before
it comes, and to the visitor when there is something to say. Two uniforms, one draw call, 6,500 triangles. The figure
is out of the source model, one of two that `build-aircraft.mjs` used to leave behind, without what the clothes cover.

**Words over the picture.** The pages cover part of the window. The camera does not turn
away to make room, which would lean every tower: the lens is shifted, by writing the two off-centre terms
of the projection matrix each frame. Anything that projects or picks goes through that matrix, so clicks
and the names over the roofs stay right.

From the seat a pad on the approach is hidden by the panel, whatever is done to the pad: the hood is three
degrees below the horizon. So on the last 150 m the pilot sits up 30 cm to see over it, to within about
40 m, and from there `ui/HoverAid.tsx` shows the pad from above.

```ts
// scene/CameraRig.tsx — all scratch objects hoisted outside
useFrame((state, dt) => {
  camera.position.lerp(seatPos, 1 - Math.exp(-8 * dt));
  camera.rotation.z = damp(camera.rotation.z, -flight.roll * 0.15, 6, dt);

  camera.fov = damp(camera.fov, 62 + speedRatio * 6, 2, dt);
  camera.updateProjectionMatrix();

  if (shake > 0) {
    camera.position.y += (Math.random() - 0.5) * shake * 0.06;
    shake = damp(shake, 0, 8, dt);
  }
});
```

Mouse look: clamp ±70° yaw, ±35° pitch, damped, auto-recentre after 2s idle.

The lag *is* the feel. Never attach the camera rigidly.

---

## Landing grade

**Rewritten by the pivot.** Sink rate survives; centreline offset and flare do
not apply to a pad. The rotary grade scores four things:

| Term | Why it is in |
|---|---|
| Sink rate at touchdown | The same instinct as before, and still the main one |
| Offset from the pad centre | Replaces centreline. A pad has a painted circle to hit |
| Drift — horizontal speed at touchdown | The rotary failure mode: landing while still sliding |
| Heading versus the pad's marked direction | Cheap, readable, and it rewards a tidy approach |

Offset is measured **radially**. A pad can be missed long and short exactly as
easily as left and right, which was never true of a 3km runway — the old grade
only measured across the centreline and would have scored an overshoot into the
next field as a perfect landing.

The verdict bands and their register stay exactly as below — dry ATC, no jokes,
and no fail state. `R` still rewinds. `Grade` also carries `onPad`, because a
gentle touchdown 30m off the pad is still a "GREASER." by sink rate alone; **the
line for missing the pad is content, not engineering**, so it is the owner's to
write in Phase 8 and the score carries it until then.

| fpm | Verdict (dry ATC register) |
|---|---|
| < 100 | `GREASER.` |
| 100–250 | `GOOD LANDING.` |
| 250–450 | `FIRM.` |
| 450–700 | `HARD LANDING. INSPECTION REQUIRED.` |
| > 700 | `THAT WAS A CONTROLLED CRASH.` |

There is no fail state. `R` starts a new landing at any time.

---

## Pages, and the screens in the panel

A page is DOM: selectable, accessible, crisp. It is a sheet 62% of the window wide (`SHEET` in
`scene/cameras.ts`, `62vw` in `ui/page.css`), and the picture is moved over to what is left. On a window
taller than wide it is the whole window, and then **nothing is drawn behind it**: the last frame is still
right, and a phone has better things to do.

Titles are `ui/Word.tsx`: the capitals of `letters.ts` as one SVG, never wider than what holds them. A name
with something in it that is not drawn is typed instead. A screen reader gets the words from the
`aria-label` of whatever holds it.

## Colour

The colours of the site are written in `built.ts`, and `palette.ts` says what each is for. The owner can change them in the
panel, which warns when what is written in one cannot be read on another: 4.5 to 1 for text, 3 to 1 for large letters. The style in
`index.html` has to be right before any script runs, so they are filled in there when the site is built. `public/favicon.svg` has a
copy that does not follow. The buildings, the sky and the lamps have colours of their own, in `themes.ts` and in what draws them.

An hour has two colours, `side` and `middle`. On the page they are `--side` and `--middle`, chosen by `data-hour`
on `<html>` and registered with `@property`, so that everything using them fades from one hour to the next by
itself. In the city they are `atmosphere.side`, mixed by `Lighting.tsx` with the rest of the light, and read by the
pads, the boards and the letters on the roofs; the screens in the panel read `THEMES` when they are drawn. The
helicopter gets its coat from `repaint` in `scene/stage.ts`.

Everything else is paper, ink, slate and sun. Fine print and hairlines are `--soft` and `--line`, which are mixed
out of whatever colour the writing around them has, so that a card needs nothing but a background and a colour.
Cards go round paper, slate and sun: `cardOf` for what is drawn, `.card` for what is styled.

A screen in the panel is a face of the model, textured from a canvas (`scene/Displays.tsx`), so it moves
with the aircraft on the same frame and sits behind a real bezel. Do not put DOM on one with drei's
`<Html transform>`: the browser composites that separately, so it trails by a frame and ignores depth.

**Throttle instrument texture updates to 10Hz, not 60Hz.** Nobody notices; you get
frames back.

**A screen in the panel is small, so nothing may soften it.** From the seat the main one is some 130 px of the display wide
on a 1920 × 1080 laptop. Three things keep the writing on it as sharp as that allows: the canvases have twice the pixels of the
drawing (one and a half times for those drawn at 10 Hz), the shader reads them a size finer than the distance asks for, in four
places per pixel (`crisp`), and they leave no alpha in the picture so that `Effects.tsx` takes them from before the smoothing
(FXAA and the glow). What is left is the number of pixels: tier `low` draws at 0.85 of the window. Titles
can be read from the seat. For the rest a click on a screen opens its page or leans in to it: the city comes first.

**The lower panel is one thing from the seat, and 160 from close to.** Up there its keys are a few pixels wide, so a click on any
of it is a click on all of it (`DESK` in `scene/Cockpit.tsx`), and `lookDown` brings it close. `lookingDown` in `sim/look.ts` is what
tells the two apart. A click that hits nothing, the stick and taking off all go back.

**What is pressed is metal.** The model has one small grey picture for all 196 controls. `MACHINED` in `scene/aircraft.ts`
makes each from its own measurements, which are in the pose texture (rows 3 to 5): knobs are knurled at the side and spun
on top, keys are milled with a bright edge, levers are chromed, and the collars they come out of are brushed. Turned and brushed metal shines
in streaks across the way the tool went, which is the one term `lamp` has for it. The shadow under each and the scale
round a knob are quads in the same mesh as the lettering, so there is no draw call for them, and no shadow map. A key that
goes in throws a smaller one.

**Draw the screens in ordinary memory** (`willReadFrequently: true`). Left to the graphics chip,
each upload made it wait for itself: 20ms, thirty times a second. The slowest twentieth of frames
went from 41ms to 20ms by that one flag.

---

## Boot sequence and shader precompilation

The most important 20 seconds in the project. Shader compilation happens on **first
render**, not on load — which is why sites stutter 4 seconds in. Kill it here.

```ts
// 1. the loader: in index.html, moved by transforms alone, so it turns while the page is busy
// 2. generate the pad and the city; download audio, decoded to memory (html5: false)
// 3. precompile EVERY shader
await renderer.compileAsync(scene, camera);
// 4. belt and braces: render one frame with everything visible, into a 1×1 target
// 5. the rehearsal, below
// 6. every BOOT_STAGE ready, and twelve frames in a row on time → the loader fades
```

**The rehearsal** (`rehearse` in `scene/WarmUp.tsx`). Compiling is not enough. The first time a page, the
controls or a cockpit screen is shown, the browser has type to measure and pictures to hand over: 56 to 77 ms
in one frame. So behind the loader the state is put through all of it: the seat with its screens, the
settings, flying by hand, all the pages. Then it is put back as it was. It sets the state directly and does
not `open` anything, so nothing is marked as read, and `#root` is inert meanwhile, so that nothing takes the
focus or is read out. A machine that has not got through it in 5 seconds is let off the rest.

---

## An even pace

A frame that takes 12 ms on a 144 Hz display was up for one refresh, or two, or three, in no order. Half to
two thirds of all frames came after a different time than the one before, and that is seen as judder however
high the average is. So the display's refresh is measured behind the loader, then what a frame costs in the
heaviest view (`fit` in `scene/QualityProbe.tsx`: drawn to the end, by reading one pixel back), and
`paceFor` in `sim/quality.ts` picks how many refreshes each one is up for: as few as fit, and never so many
that it is slower than an ordinary display. If none fit, the resolution goes down a tier and it is measured
again. `runFrames` in `scene/frameClock.ts` keeps to it, in place of R3F's own loop (`frameloop="never"`).

---

## Performance budget — hard ceilings

| Metric | Ceiling |
|---|---|
| Draw calls | 100 |
| Visible triangles | 150k |
| GPU memory | 150MB |
| Total download | 40MB |
| Allocations in frame loop | **0** |
| Realtime shadow-casting lights | **0** |

**Rules:**

- **Bake all lighting.** How much sky each part of the aircraft sees is worked out by the build
  script and stored per vertex; the city's shade, and the shadows of its one daytime sun, are painted
  once at start-up (`Ground.tsx`); the aircraft's shadow is its own outline, drawn once (`BlobShadow.tsx`).
- **Instance everything repeated** — pad lights, approach lights, buildings, trees.
  1000 lights = 1 draw call via `InstancedMesh`.
- **One texture atlas** for the world, one for the cockpit. KTX2/Basis compressed —
  uploads to the GPU already compressed, less VRAM, faster.
- **Aggressive fog + LOD.** Haze hides the draw-distance cut and looks good at golden
  hour. Free art direction.
- **Cap DPR:** `Math.min(devicePixelRatio, 1.5)`.
- **Split a shader rather than branch in it.** Windows (ANGLE on D3D11) compiles a branch with
  a texture read in it by running both sides. One ground shader for river and street cost
  8.0ms at the pad; four shaders on the same mesh cost less for four draw calls.
- **Never paint thousands of blurred shapes on a GPU canvas.** It hung the owner's Intel driver
  four times. Use `willReadFrequently: true` and one path.
- **Hoist scratch objects** outside `useFrame`. Never `new Vector3()` in the loop.
- **Never `setState` per frame.**

**Post stack (cheap only):** half-res bloom, LUT colour grade, vignette, subtle grain, and FXAA (owner's
call, 2026-12-25).
No SSAO, no SSR, no depth of field. Those four do 90% of the perceived quality.

**Adaptive quality:** high / med / low is chosen behind the loader, see "An even pace", because a change
costs one frame of 35 ms. In flight it only goes down, and only when a tenth of the frames have been late for
two seconds running: a machine that has become slower since. Manual override in the menu.

---

## Assets

The aircraft in `public/models` is the only model that ships; the rest of the world is generated
in code. See "Where the 3D comes from" in `ARCHITECTURE.md`. The sounds in `public/audio` are
generated by `scripts/build-audio.mjs` and `scripts/build-voice.py`.

---

## Audio

5% of the effort, 40% of the perceived realism. Do not skip it.

| Sound | Behaviour |
|---|---|
| Rotor loop | `Howler.rate()` pitch-shifted by collective and airspeed |
| Wind loop | Volume by airspeed |
| Blade slap | Rises with descent rate — the sound a helicopter makes on approach |
| Touchdown | Skid contact, intensity by sink rate |
| Callouts | five hundred / one hundred / fifty / over the pad |
| ATC | Dry, professional, radio-EQ filtered |
| Switches | One click, pitched by the kind of control |
| Reading aloud | The browser's own voices, for whatever is open |

Autoplay is blocked until a user gesture — the button on the start screen
is that gesture. Problem solved by design.

---

## Testing and tooling

| Concern | Tool |
|---|---|
| Flight model correctness | `vitest` on pure `sim/` functions |
| Frame budget | `r3f-perf` overlay at `/?perf` in development, and the budget checks in `npm run test:e2e` |
| GC spikes | Chrome DevTools → Performance → Memory track |
| Draw call inspection | Spector.js |
| Real-device check | The worst laptop and mid-range Android available |

Lighthouse is not a useful signal for this project. Framerate and hitch-count are.
