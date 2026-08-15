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
│   │  HUD          │ zustand│  approach.ts             │   │
│   │  RadioCall    │ (rare) │  grading.ts              │   │
│   │  Chapter (FMS)│        │  input.ts                │   │
│   │  Skip page    │        │  loop.ts (fixed 60Hz)    │   │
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
│   │  CameraRig · Helicopter · Helipad · Terrain · Sky · │ │
│   │  Chevrons (instanced) · Effects (post stack)        │ │
│   └─────────────────────────────────────────────────────┘ │
│                            │ WebGL                         │
└────────────────────────────┼──────────────────────────────┘
                             │
              ┌──────────────▼───────────────┐
              │  Static CDN (Vercel/Netlify) │
              │  .glb (Draco) · .ktx2 · audio│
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
- Subscribes to zustand for *discrete* state only: phase, current pad, prompt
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
      │          stepFlight(flight, dt)   → attitude, heading, speed, integrate
      │          correct(flight, pad, dt) → invisible approach-funnel nudge
      │          checkGround(flight)      → touchdown detection
      │
      ├─ returns alpha                    → interpolate render position
      │
      ├─ CameraRig                        → damp seat pos, roll lean, FOV, shake
      ├─ Chevrons                         → material colour only (positions static)
      └─ Instruments                      → throttled to 10Hz, not every frame
      │
      ▼
  discrete events only (touchdown, gear, phase change)
      │
      ▼
  zustand → React re-render → HUD / RadioCall / Chapter
```

## Phase state machine

```
        ┌──────┐  battery switch   ┌──────────┐  START (space)
        │ boot │──────────────────►│ briefing │────────────────┐
        └──────┘                   └──────────┘                │
             ▲                                                 ▼
             │                                            ┌─────────┐
             │                              R (rewind) ◄──│ flying  │
             │                                            └────┬────┘
             │                                       touchdown │
             │                                                 ▼
        ┌────┴────┐   depart (next pad)                 ┌──────────┐
        │ chapter │◄─────────────────────────────────────│  landed  │
        └─────────┘        SPACE — OPEN CHAPTER          └──────────┘

   SKIP is reachable from any phase → static portfolio route
```

## Module boundaries

| Module | Owns | Must not |
|---|---|---|
| `sim/` | Flight maths, approach funnel, grading, input, loop | Import React or Three |
| `scene/` | All 3D objects, camera, post-processing | Call `setState`, allocate in loop |
| `ui/` | DOM overlays, FMS content, skip page | Read `flight` on a per-frame basis |
| `content/` | Typed placeholder data | Contain any logic |
| `store/` | Discrete game state | Hold per-frame values |

## Asset pipeline

```
Sketchfab download (glTF + PNG)  →  assets-src/<name>/x/   (gitignored)
      │
      ▼
scripts/build-models.mjs <name> [maxTextureSize]
      │
      ├─ sharp: force sRGB, resize, PNG → webp
      │         (lossless for normal / metallicRoughness maps)
      ├─ gltf-transform: prune → dedup → weld
      └─ gltf-transform: Draco, --quantize-position 14
      │
      ▼
public/models/<name>.glb   ← this is what ships
      │
      ▼
Preloaded during boot → shaders precompiled → nothing loads mid-flight
```

`sharp` does the texture pass rather than `gltf-transform optimize
--texture-compress`, which dies on this download's palette PNGs with
"colourspace: parameter space not set".

Draco means the decoder has to be served too: it is copied to `public/draco/`
from three's own distribution, so boot never depends on a CDN.

Blender still owns lightmap bakes and any terrain kit. Commands live in
`TECHNICAL.md`.

## Four helipads from one kit

Each pad is a **re-dressing**, not a new asset set. One downloaded pad model,
one aircraft, four lighting treatments:

| Pad | Time of day | Weather | Palette | Difficulty |
|---|---|---|---|---|
| 1 | Morning, clear | Calm | Warm neutral | Easiest |
| 2 | Golden hour | Light haze | Amber | Easy |
| 3 | Dusk | Fog / low vis | Cool blue | Moderate |
| 4 | Night | Crosswind | Deep blue + pad lights | Hardest |

Same geometry kit, different lighting bake, palette, fog density, and wind constant.
This is the largest scope saving in the project and it makes the world feel *more*
coherent, not less.

## Loading strategy

Pads 2–4 are **not** loaded at boot. They stream during the cruise segment between
chapters — a deliberately calm, low-detail phase where a background load is invisible.

Boot loads: the aircraft, pad 1, sky, all audio, all shaders. The aircraft is one
model serving every view, so switching camera never loads anything.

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
