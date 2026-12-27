# ARCHITECTURE

## Shape of the system

A static, client-side application. No server is required for the core experience.
An optional lightweight backend exists only for telemetry and the global logbook,
and the site must remain fully functional when it is unreachable.

```
┌───────────────────────────────────────────────────────────┐
│                        BROWSER                            │
│                                                           │
│   ┌───────────────┐        ┌──────────────────────────┐   │
│   │  React (UI)   │        │  Simulation (no React)   │   │
│   │  ───────────  │        │  ──────────────────────  │   │
│   │  Boot         │◄─────► │  flightModel.ts          │   │
│   │  HUD          │ zustand│  route.ts, assist.ts     │   │
│   │  RadioCall    │ (rare) │  grading.ts              │   │
│   │  Bar, Page    │        │  input.ts                │   │
│   │  Plain page   │        │  loop.ts (fixed 60Hz)    │   │
│   └───────────────┘        └────────────┬─────────────┘   │
│                                         │ mutates          │
│                            ┌────────────▼─────────────┐   │
│                            │  flight (plain object)   │   │
│                            │  pos, vel, pitch, roll,  │   │
│                            │  heading, speed, throttle│   │
│                            └────────────┬─────────────┘   │
│                                         │ read via refs    │
│   ┌─────────────────────────────────────▼───────────────┐ │
│   │           R3F Scene (@react-three/fiber)            │ │
│   │  CameraRig · Helicopter · Helipad · City · Sky ·    │ │
│   │  Terminals · PlaceNames · Rain · Effects (post)      │ │
│   └─────────────────────────────────────────────────────┘ │
│                            │ WebGL                         │
└────────────────────────────┼──────────────────────────────┘
                             │
              ┌──────────────▼───────────────┐
              │  Static CDN (Vercel/Netlify) │
              │  code · aircraft · audio      │
              └──────────────────────────────┘

              ┌──────────────────────────────┐
              │  OPTIONAL backend (Phase 7)  │
              │  POST /flights  GET /logbook │
              │  Site works fully without it │
              └──────────────────────────────┘
```

## The critical boundary: React vs simulation

This is the single most important architectural rule in the project.

**Simulation layer** (`src/sim/`)
- Pure TypeScript. Imports nothing from React or Three.
- Owns the mutable `flight` object, updated 60 times per second.
- Unit-testable in isolation.

**Render layer** (`src/scene/`)
- Reads `flight` inside `useFrame` via refs and writes directly to `object3D.position`.
- Never calls `setState`.

**UI layer** (`src/ui/`)
- Subscribes to zustand for *discrete* state only: phase, current place, prompt
  text, radio line, last score, quality tier.
- Re-renders roughly 20 times per session, not 60 times per second.

Violating this boundary is how the project loses its framerate. It is not recoverable
by optimisation later; it has to be right from the first commit.

## Data flow, one frame

```
requestAnimationFrame
      │
      ▼
useFrame(delta)
      │
      ├─ readInput()                      → writes flight.inPitch/inRoll/inThrottle
      │
      ├─ advance(delta, stepFlight)       → fixed 60Hz accumulator
      │     └─ per step:
      │          by hand:   helm(flight)            → lifting off, and square onto a deck
      │                     stepFlight(flight, dt)  → attitude, heading, speed, integrate
      │                     assist(flight, pad, dt) → walls, roofs, the last metres
      │          autopilot: stepRoute(flight, dt)   → the next point of one planned curve
      │          checkGround(flight)      → touchdown detection
      │
      ├─ returns alpha                    → interpolate render position
      │
      ├─ cameras.ts                       → which camera shows this best, and where it is
      ├─ PlaceNames                       → moves four DOM labels by transform
      └─ Instruments                      → throttled to 10Hz, not every frame
      │
      ▼
  discrete events only (touchdown, phase change)
      │
      ▼
  zustand → React re-render → HUD / RadioCall / Page
```

## Phase state machine

```
 boot ───────────► landed ──NEXT───► flying ──touchdown──► landed
                   │                   │
                   └────────┬──────────┘
                            ▼
                          page ──close──► landed, at the place where that page is kept
```

`landed` has a flag, `onPad`: down anywhere else, the only offer is to be flown to a pad. Who does the
`flying` is chosen on the start screen and is `auto` in `store/useCockpit.ts`: it stays as it is from one
flight to the next, the menu changes it, and touching the controls takes them. With `arrows` off nobody says
where to. Either way the phases, the prompt and the places are the same. In `boot` the city is not
drawn: the aircraft hangs in a studio in front of its owner's name (`scene/stage.ts`). The simulation holds still in `page`, but the place beside
it goes on being drawn, unless the page covers the whole screen (`scene/Effects.tsx`). After a landing by
the autopilot `CameraRig` opens the page of that place. The plain page is a route of its own, reachable from every phase.

## Module boundaries

| Module | Owns | Must not |
|---|---|---|
| `sim/` | Flight maths, the route, help by hand, grading, input, loop, where everything stands | Import React or Three |
| `scene/` | All 3D objects, camera, post-processing | Call `setState`, allocate in loop |
| `ui/` | DOM overlays, FMS content, skip page | Read `flight` on a per-frame basis |
| `content/` | Typed placeholder data | Contain any logic |
| `store/` | Discrete game state | Hold per-frame values |

## Where the content comes from

`content/portfolio.json` is the only file with facts about the owner, and `content/portfolio.ts` says what is in it. `vite.config.ts`
takes out what is hidden before anything is built, and puts the title and description into `index.html`. `store/library.ts` flattens it
into numbered entries, which is what a key, a knob, a screen, the computer's search and a page all
point at. What is still `PLACEHOLDER` gets a stand-in there ("PROJECT 2"), so nothing downstream
has to know. `ui/parts.tsx` lays a section out once, for the pages beside the city and the plain page.

## The panel

`npm run admin` is the development server with `admin/server.ts` in front of it. Nothing in `src/` knows about it, and nothing of it is
in a build. It writes `portfolio.json`, `public/resume.pdf` and `public/projects/`, and nothing else: no commit, no push.

- **What is typed** goes to the server half a second after the last key. The server gives it to Vite in place of the file, so the site
  beside the form is the real site with the new words. Only Save writes. What is typed remembers which file it was typed over, and is
  not saved over another one.
- **`admin/check.ts`** is the form of the file and what is wrong with what is in it. The panel shows it, the server refuses what
  the site could not start with, and `npm test` holds the file itself to it.
- **The board rows** in the form are made by `scene/board.ts`, the same code that puts them on the board in the city.
- **Sections of the owner's own** are in `own` in the file, which is not there for as long as there are none. Those with a `pad`
  follow `STANDING` in `SECTIONS`, and with that they are on the lamps, the knob, the bar and in the search; the ones without are on
  the plain page only. The panel picks the pad (`quietest` in `check.ts`) and writes it down, so a section does not move to another
  helipad because something else has become longer.
- **How the site was built** is in `src/built.ts` (the hour and the view of a first visit, the colours) and `content/story.ts` (the
  pilot's lines). `start`, `colours` and `pilot` in the file have only what the owner has changed of it, so "as it was" is to take it out
  again, and none of them is there as long as nothing is changed. `built.ts` also fills in `index.html`, for `vite.config.ts`, and must
  not load `portfolio.json`: Vite would start again at every save.
- **The door**: the server listens on 127.0.0.1, answers only requests that come from its own page, and wants the password. A
  scrambled copy of that is in `.env.admin.local`, which git ignores and Vite gives to nobody. Five wrong tries cost a minute.

## Where the 3D comes from

The aircraft is a real model; the world it flies over is generated from code at start-up
(owner's call, 2026-12-25; see `PROGRESS.md`).

| File | Makes |
|---|---|
| `public/models/` | The EC135, made from the CC BY source by `scripts/build-aircraft.mjs` and `build-livery.py`. The pilot is out of it too. Credited in the menu (`content/credits.ts`) |
| `scene/aircraft.ts`, `aircraft.json` | Its materials, and the numbered list of its controls and screens |
| `scene/Cockpit.tsx` | Finding, working and moving the controls; their lettering |
| `scene/Levers.tsx` | The stick, collective and pedals: they follow the flight, and can be dragged. The pilot's hands go with them, and the pilot looks about |
| `scene/Arrows.tsx` | The way to the next pad for whoever flies by hand: eight arrows on the way, and a beam that stands on the pad |
| `content/story.ts`, `ui/Narrator.tsx` | What the pilot says, and when |
| `ui/Tools.tsx` | The five buttons at the bottom right: hour, weather, sound, view, next helipad |
| `content/discover.ts`, `ui/Tour.tsx`, `ui/ControlTip.tsx` | What every control is for: in a tip, in the menu, and shown round |
| `scene/cameras.ts`, `CameraRig.tsx` | Every shot, which of them is on, and the frame loop |
| `scene/Displays.tsx`, `instruments.ts` | What the screens and round gauges show |
| `sim/site.ts` | The shape of the town: banks, islands, ground height, and how high the roofs are |
| `scene/city.ts` | Where every building, street, tree, lamp and car goes. Plain numbers, tested |
| `scene/Buildings.tsx`, `Streets.tsx`, `CityLights.tsx`, `Ground.tsx` | Draw it |
| `scene/Helipad.tsx` | The four decks, their markings, and the compound of whichever is nearest |
| `scene/terminalPlan.ts`, `board.ts` | The terminal: what its board says, how words fit on a row, and what the building is made of. Tested |
| `scene/Terminal.tsx` | Its flaps, its glass and its stone, and clicking a row |
| `scene/stage.ts`, `Studio.tsx` | The start screen: what moves when, and the backdrop, the words and the two sides that close and open |
| `scene/ribbon.ts` | The band of skills going by there, and which of them is under the pointer |
| `palette.ts` | Every colour of the site, by hour. `TECHNICAL.md`, "Colour" |
| `built.ts` | What the owner can have another way, as it was built, and `index.html` with the owner's words, hour and colours in it. Tested |
| `letters.ts` | The extra-wide capitals, as paths, and how far apart they stand. No font is loaded |
| `ui/Word.tsx`, `scene/lettering.ts` | The same letters as a title on a page, and as shapes for the start screen and the roofs. Tested |
| `scene/PlaceNames.tsx`, `ui/Places.tsx` | The four names over the roofs |
| `scene/themes.ts`, `atmosphere.ts`, `Rain.tsx` | The sky: three times of day by three kinds of weather |

One mesh is one draw call, however many parts go into it. The cockpit's 196 controls are part
of one mesh: each vertex carries its control's number, and the vertex shader turns or presses
it in its socket from a small texture of poses.

A click goes from the pointer to a box (`Cockpit.tsx`), to that number's entry in
`content/cockpit.ts`, to `store/useCockpit.ts`, which does it: opens or shows an entry of the
library, or sets a plain number in `scene/switches.ts` that shaders and sounds read. Adding a
control is one line of data.

## One city, four places

`PADS` in `sim/pad.ts` says where the four decks are, how high, and which way to face when standing on
them. Each stands on a different piece of the same city, which is what tells them apart:

| Pad | Stands on | Holds |
|---|---|---|
| 1 | The first island, with a footbridge | ABOUT, SKILLS |
| 2 | A roof, 34 m up | EDUCATION, EXPERIENCE |
| 3 | The second island, 576 m up the river | PROJECTS |
| 4 | The park on the west bank | ACHIEVEMENTS, CONTACT |

`STANDING` in `content/portfolio.ts` says which section is at which pad (`SECTIONS` is those and the ones the owner has added), and `PAGES` which of them have a page of
their own: the first at each pad, and CONTACT. `PLACES` is what the pads are called. Everything else follows from
those three lists: the terminals, their boards, the labels, the map, the computer, the order of the tour.

**The terminals** are one building, four times, 34 m in front of whoever stands on the pad; `HALL` in
`city.ts` is its outline, which the roofs, the trees and the shading read. The board is one rectangle:
a texel of a small texture says which sign each flap shows, and the shader draws the plastic, the hinge
and the falling leaf, from nothing but the time since it began to turn. The hall behind the glass is
not built either: each pixel follows its own line of sight to a ceiling, a floor or a wall. A board has
six rows of twenty-six; what does not fit is counted on the last row and is on the page.

**The autopilot** (`sim/route.ts`) does not fly the flight model. It works out one smooth curve when it
sets off, over the highest roof on the way, and the attitude and the levers are worked back from it.
The twelve flights between them take 18 to 23 seconds. Whoever flies by hand is shown
the way by arrows, which steer nothing: `TECHNICAL.md`, "Getting there".

**The sky** is two separate choices. `THEMES` holds light and colour for DAY, DUSK and NIGHT; `AIR` holds
what CLEAR, HAZE and RAIN do to them. Uniforms ease from one to the next, so nothing is compiled or
rebuilt. Daylight comes from one fixed sun whose shadows are painted once at start-up. `store/sky.ts`
is LIVE: rough position, one request to Open-Meteo (free, no key, nothing about the visitor but a
position rounded to 0.1°), and the clock alone if either is refused.

## Loading strategy

Boot loads everything: the aircraft, the city, all audio, all shaders. Behind the loader it also goes
through all of it once, so that no first time is left for the visitor. There is no second load. The
aircraft is one model serving every view, so switching camera never loads anything.

## Optional backend (Phase 7 only)

If built, it does exactly one thing: record landings and serve a global logbook.

```
POST /api/flights   { pad, score, fpm, offset, drift, durationMs }
GET  /api/logbook   → top N landings + aggregate stats
```

Rules:
- Fire-and-forget on the client. Never blocks or awaits in the render path.
- Every consumer has a static fallback. If the API 500s at 2am, the site is unaffected.
- Rate limited. No PII. No auth. No user accounts.
