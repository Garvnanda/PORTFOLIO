# TECHNICAL

## Stack

### Frontend core

```bash
npm create vite@latest flight-portfolio -- --template react-ts
cd flight-portfolio

# 3D
npm i three @react-three/fiber @react-three/drei @react-three/postprocessing

# state, motion, audio
npm i zustand gsap howler

# dev
npm i -D @types/three r3f-perf leva vite-plugin-glsl
```

| Package | Why this one |
|---|---|
| `vite` | Fast HMR, good tree-shaking, first-class glTF/asset handling |
| `three` | The renderer. Pin the version — R3F is version-sensitive. |
| `@react-three/fiber` | React renderer for Three. Keeps scene graph declarative. |
| `@react-three/drei` | `useGLTF`, `<Html transform occlude>`, `<Environment>`, `<Instances>` |
| `@react-three/postprocessing` | Bloom / LUT / vignette / noise, all half-res capable |
| `zustand` | Discrete state outside React's render cycle. No context re-render storms. |
| `gsap` | Camera timelines for touchdown → chapter transitions |
| `howler` | Audio with explicit decode control and `rate()` for engine pitch |
| `r3f-perf` | Live draw calls / triangles / GPU memory. Keep visible all through dev. |
| `leva` | Dev-only slider panel for tuning flight constants. Strip from prod build. |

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

Vercel or Netlify. Static output with long-cache immutable asset headers:

```
/assets/*  Cache-Control: public, max-age=31536000, immutable
/index.html Cache-Control: no-cache
```

Brotli enabled. `.glb` and `.ktx2` are already compressed — do not double-compress.

---

## Flight model

Seven tunable constants. Pure functions. No React.

**The aircraft is a helicopter** (owner's call, 2026-08-15). It flew a cyclic
and collective model for one day (2026-08-16). **As of 2026-08-17 it does not
any more** — see "Decision: arcade controls" in `PROGRESS.md`. The owner flew
the cyclic model and it still read as an airplane: banking to turn, pitching to
change speed. Both are indirect — command an attitude, wait for the aircraft to
catch up — and indirection is what reads as "airplane" regardless of how the
attitude itself behaves. The current model commands velocity straight from the
keys, no attitude anywhere in it.

### The arcade model

Still seven constants, still damped, still no physics engine. Three axes, six
keys, no chords — each key drives one number directly.

| Key | Drives |
|---|---|
| Shift / Ctrl | Speed — past cruise, or down toward a stop |
| Up / Down | Vertical speed, directly |
| Left / Right | Sideways speed, directly — **never a turn** |

W/A/S/D alias the arrows for muscle memory; they are not a fourth axis.

```ts
export const TUNING = {
  CRUISE_SPEED: 40, // m/s, the speed with neither Shift nor Ctrl held
  MAX_SPEED:    55, // m/s, full Shift
  SPEED_RATE:   0.6, // 1/s — how quickly speed follows Shift/Ctrl
  VS_MAX:       5,   // m/s, vertical speed at full Up or Down
  VS_RATE:      2.0, // 1/s — how quickly vertical speed follows Up/Down
  LAT_MAX:      8,   // m/s, sideways speed at full Left or Right
  LAT_RATE:     2.0, // 1/s — how quickly sideways speed follows Left/Right
};
```

Four differences that matter, most of them stripped-out rather than added:

1. **No attitude.** `Flight` has no `pitch` or `roll` field any more. The
   aircraft never banks, never noses down — Shift/Ctrl/Up/Down/Left/Right each
   damp a velocity component straight toward a target. What the airframe looks
   like is not a proxy for what it is about to do; they are the same number.
2. **Heading never changes.** There is no yaw input at all. Left/Right is a
   pure sideways translation in world space, not a turn — the exact control
   that used to read as "still an airplane" (bank-to-turn) is gone, not tuned.
3. **Neutral is cruise, not idle.** With no Shift and no Ctrl held the target
   speed is `CRUISE_SPEED`, not zero — this is the "automatic acceleration"
   the owner asked to keep: press START and the aircraft is already flying
   itself forward, no key required. Ctrl pulls that down toward a stop; there
   is no reverse.
4. **No stall, no gear.** Unchanged from the cyclic model — the EC135 has
   skids, so `GEAR UP` / `GEAR DOWN` were never brought back.

**The rotor spins down after landing, not on landing.** `Flight.rotorSpeed`
(0..1) damps toward 0 once `onGround`, at a slow rate (~3-4s to a stop) so the
blades visibly wind down rather than snapping still — and back toward 1 fast
(~0.3s) the moment Up is pressed to lift off again. `scene/Helicopter.tsx`
reads it directly from the sim singleton every frame, the same way
`CameraRig` reads `flight` itself, rather than through a prop a parent would
have to re-render to update.

**Tuning is the job, not the maths.** Signs it's right: releasing everything
holds a steady cruise; Shift/Ctrl/Up/Down/Left/Right each answer immediately
and settle without overshoot; nothing the player does ever rotates the
airframe.

The constants are **not** hard-coded: the owner's Phase 1 call was that
sensitivity and speed are player preferences, so they ship as low/med/high
presets in `sim/presets.ts`. Sensitivity drives `SPEED_RATE`/`VS_RATE`/
`LAT_RATE`; speed drives `CRUISE_SPEED`/`MAX_SPEED`.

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

## The approach funnel

`sim/approach.ts`, which replaced `sim/corridor.ts` with the rewrite. Same idea,
different shape:

- The approach runs down a **6° path to a hover point 30m above the pad**, not a
  3° glideslope to a 3km runway. Steeper because a helicopter can fly it, and
  because a shallow approach puts the pad under the nose where it cannot be
  seen. The last 30m are flown vertically, on Up/Down alone.
- Lateral slack narrows onto the **pad centre**: 200m at 1.6km out, 8m at the
  pad. A far tighter target than a 45m-wide strip — but the aircraft can stop
  and correct, which a fixed-wing cannot.
- **The vertical correction pushes `vs` directly, in m/s.** There is no pitch to
  nudge and no collective layer between the correction and the number it moves —
  Up/Down drive vertical speed with nothing in between, so the funnel does too.
- **The lateral correction is unconditionally a sideways push on `latSpeed`.**
  The arcade control scheme dropped the turn along with the bank that used to
  drive it, so the earlier version's "steer when moving, slide when slow"
  branch has nothing left to steer with — removed rather than kept as a branch
  that can no longer fire.
- The rule that matters carries over unchanged, from every version of this file:
  **inside the funnel the correction is exactly zero**, so the player never
  feels it. It only bites when they are about to lose the pad.

Slack *below* the path stays asymmetric, for the same reason it was on the
runway: symmetric slack is wider than the path's own height for most of the
approach, so "too low" becomes unreachable and the aircraft is free to descend
into the ground short of the pad. A unit test covers the case.

### Distances

`START_DISTANCE` is 1400m and `REWIND_DISTANCE` 900m, **not the 2km
`IMPLEMENTATION.md` asks for**. That figure was set for an airliner holding
55-90 m/s, where 2km is about half a minute. This helicopter cruises at 40 and
can stop dead, so the same 2km is nearer fifty seconds of re-flying — and with
no fail state anywhere, `R` gets pressed a lot. What the doc is protecting is
that a retry costs seconds rather than a commute; these numbers protect it
better than its own do.

---

## Input — three axes, arcade-direct

```ts
// sim/input.ts
const keys = new Set<string>();
addEventListener('keydown', e => { keys.add(e.code); if (SIM_KEYS.has(e.code)) e.preventDefault(); });
addEventListener('keyup',   e => keys.delete(e.code));
addEventListener('blur',    () => keys.clear());   // prevents stuck keys on tab-away

export function readInput(f: Flight) {
  f.inSpeed    = bit('ShiftLeft') - bit('ControlLeft');
  f.inAltitude = bit('ArrowUp','KeyW') - bit('ArrowDown','KeyS');
  f.inLateral  = bit('ArrowRight','KeyD') - bit('ArrowLeft','KeyA');
}
```

**Rewritten 2026-08-17** for the arcade control scheme — see "Decision: arcade
controls" in `PROGRESS.md`. The keys read directly as the three velocity axes
the flight model commands; there is no cyclic or collective layer between them
any more. W/A/S/D alias the arrows rather than driving a separate pitch/roll
pair, which is what they did under the cyclic model.

**Context action** — one key that is always correct. Two labels now, not four:
the gear prompts described a control the EC135 does not have.

```ts
export function contextAction(f: Flight, phase: Phase) {
  if (phase === 'briefing')  return 'START';
  if (phase === 'chapter')   return null;
  if (f.onGround)            return drift(f) < 2 ? 'OPEN CHAPTER' : null;
  return null;
}
```

Nothing has earned the freed slot, so it stays empty. Two labels is not a poorer
context system than four — it is one with nothing in it that lies. The HUD shows
`SPACE — OPEN CHAPTER` only when the action exists.

**No chorded key combos.** Undiscoverable, awkward, and blocked by keyboard ghosting.

---

## Camera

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

There is no fail state. `R` rewinds to 2km out at any time.

---

## Chapter rendering (FMS)

Use `<Html transform occlude>` anchored to the display mesh. Real DOM projected into
3D: selectable text, CSS styling, accessible, crisp at any zoom.

```tsx
<Html transform occlude distanceFactor={1.2} position={FMS_ANCHOR} rotation={FMS_TILT}>
  <div className="fms">{blocks.map(renderBlock)}</div>
</Html>
```

Click the display → GSAP eases the camera to a straight-on view. Click away → back to seat.

**Throttle instrument texture updates to 10Hz, not 60Hz.** Nobody notices; you get
frames back.

---

## Boot sequence and shader precompilation

The most important 20 seconds in the project. Shader compilation happens on **first
render**, not on load — which is why sites stutter 4 seconds in. Kill it here.

```ts
// 1. aircraft first — it is the only thing on screen at boot (13.3MB, Draco)
// 2. parallel download: pad, terrain, audio
// 3. battery switch → user gesture unlocks audio
// 4. precompile EVERY shader
await renderer.compileAsync(scene, camera);

// belt and braces: render one 1×1 frame with everything visible
const size = renderer.getSize(new THREE.Vector2());
scene.traverse(o => (o.visible = true));
renderer.setSize(1, 1); renderer.render(scene, camera);
renderer.setSize(size.x, size.y);

// 5. warm pools — instantiate every particle, instanced mesh, pooled object
// 6. Howler decode all audio (html5: false → decodes to memory)
// 7. avionics self-test completes → READY FOR DEPARTURE
```

Each stage advances the sequence. It reads as a pre-flight check, not a loading bar.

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

- **Bake all lighting** into lightmaps in Blender. One baked blob shadow under the
  aircraft. Biggest quality-per-millisecond win available.
- **Instance everything repeated** — pad lights, approach lights, buildings, trees.
  1000 lights = 1 draw call via `InstancedMesh`.
- **One texture atlas** for the world, one for the cockpit. KTX2/Basis compressed —
  uploads to the GPU already compressed, less VRAM, faster.
- **Draco-compress** all geometry.
- **Aggressive fog + LOD.** Haze hides the draw-distance cut and looks good at golden
  hour. Free art direction.
- **Cap DPR:** `Math.min(devicePixelRatio, 1.5)`.
- **Hoist scratch objects** outside `useFrame`. Never `new Vector3()` in the loop.
- **Never `setState` per frame.**

**Post stack (cheap only):** half-res bloom, LUT colour grade, vignette, subtle grain.
No SSAO, no SSR, no depth of field. Those four do 90% of the perceived quality.

**Adaptive quality:** measure mean frame time over the first 3s of flight, silently
select high / med / low. Manual override on the overhead panel.

---

## Asset pipeline commands

One command, because the steps have to run in the same order every time:

```bash
node scripts/build-models.mjs ec135 1024     # assets-src/ec135/x -> public/models/ec135.glb
node scripts/build-models.mjs helipad 1024
```

It does: sharp (force sRGB, resize, PNG to webp, lossless for normal and
metallicRoughness maps), then `gltf-transform prune / dedup / weld`, then
`gltf-transform draco --quantize-position 14`.

Two things worth knowing before reaching for `gltf-transform optimize` instead:

- `--texture-compress` fails on these downloads with `colourspace: parameter
  space not set` — libvips chokes on the palette PNGs. Forcing sRGB in sharp
  first is the fix.
- Draco needs its decoder served. It is copied from
  `node_modules/three/examples/jsm/libs/draco/` into `public/draco/`, and
  `useGLTF(url, '/draco/gltf/')` points at it, so boot never depends on a CDN.

`gltfjsx` is not used: both models load whole through `useGLTF`, and their
moving parts are found by name (`Rotor_Main_01`, `Rotor_Rear_02`).

| Asset | Source | Note |
|---|---|---|
| Aircraft — `EC 135` by GRIP420 | Sketchfab, CC-BY-4.0 | Cockpit, exterior and crew in one model. 13.3MB shipped |
| Landing site — `Heliport Helipad air base helicopter` by ahmagh2e | Sketchfab, CC-BY-4.0 | 12.0MB shipped. Replaces an entire airport |
| Terrain kit | Blender, modular | ~6 building shapes, terrain chunks, trees, pad surrounds |
| Pads 2–4 | Re-dress the same kit | Palette, bake, fog, wind differ. Geometry does not. |
| Sky | HDRI or procedural gradient + cloud planes | Where the graphics impression actually comes from |
| Audio | Freesound / commercial pack | Rotor, wind, skid contact, radio blips |

**CC-BY means the credit ships too.** Both models require attribution on the
page; it lives in `content/credits.ts`. Downloading the model rather than
embedding it is also what removes Sketchfab's loading screen, watermark and
third-party code entirely — none of that was ever a property of the model.

**The "never model the aircraft exterior" rule is withdrawn.** It was written
when pilot POV was the only view; the owner has since asked for chase and wing
views, and the aircraft now arrives as one model carrying its own exterior.
Only one view renders at a time, so the per-frame triangle ceiling survives —
**the binding constraint is the 40MB download**, and at 25.3MB for two assets it
is already the tightest number in the project.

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
| Touchdown silence | 2 seconds of nothing, then the chapter opens |

Autoplay is blocked until a user gesture — the battery switch in the boot sequence
is that gesture. Problem solved by design.

---

## Testing and tooling

| Concern | Tool |
|---|---|
| Flight model correctness | `vitest` on pure `sim/` functions |
| Frame budget | `r3f-perf` overlay, kept on all through development |
| GC spikes | Chrome DevTools → Performance → Memory track |
| Draw call inspection | Spector.js |
| Real-device check | The worst laptop and mid-range Android available |

Lighthouse is not a useful signal for this project. Framerate and hitch-count are.
