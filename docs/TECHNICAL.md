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

**The aircraft is a helicopter** (owner's call, 2026-08-15 — see `PROGRESS.md`).
The section below is the target. `sim/flightModel.ts` still implements the
fixed-wing model that shipped in Phase 1 and is kept here underneath, because
the rewrite has not happened yet and a doc that describes code nobody has
written is worse than one that says so.

### The rotary model (target)

Same shape as before: seven constants, damped, no physics engine. The
substitution is small and the five keys do not change — only what they mean.

| Key | Fixed-wing meaning | Rotary meaning |
|---|---|---|
| W / S | Pitch | Cyclic fore/aft — nose down accelerates, nose up decelerates |
| A / D | Roll | Cyclic lateral — bank, which turns the aircraft |
| Shift / Ctrl | Throttle | Collective — climb and descend |

```ts
export const TUNING = {
  CYCLIC_RATE:   0.9,   // rad/s at full input — attitude response
  BANK_RATE:     1.6,   // rad/s
  TURN_GAIN:     0.9,   // rad/s of heading per rad of bank
  MAX_SPEED:     55,    // m/s — a helicopter cruises far slower than an airliner
  ACCEL_GAIN:    26,    // m/s² per rad of nose-down cyclic
  DRAG_K:        0.35,  // 1/s — what makes a hover settle instead of drifting
  COLLECTIVE_K:  6,     // m/s of vertical speed at full collective
};
```

Three differences that matter, all of them consequences of the aircraft:

1. **Speed is not a lever, it is a result.** Nose-down accelerates, drag bleeds
   speed back off. There is no `MIN_SPEED` — a helicopter can sit still, which
   is the whole point of the landing.
2. **Vertical speed is decoupled from attitude.** Collective drives it directly,
   rather than pitch driving it through airspeed. This is the single biggest
   change in feel and it is what makes a pad landing possible at all.
3. **No stall, no gear.** The EC135 has skids. The `GEAR DOWN` context action
   goes; something else takes that slot or the slot stays empty.

Signs the tuning is right: a hover holds without constant correction; small
cyclic inputs translate the aircraft rather than swinging it; the aircraft
settles when the controls are released instead of drifting away.

### The fixed-wing model (what the code still does)

```ts
// sim/flightModel.ts — TO BE REPLACED
export const TUNING = {
  PITCH_RATE:  0.7,    // rad/s at full input
  ROLL_RATE:   1.4,
  TURN_GAIN:   0.6,    // roll → heading change
  MAX_SPEED:   90,     // m/s
  MIN_SPEED:   55,
  CLIMB_GAIN:  55,     // m/s vertical per rad pitch, at full speed
  THROTTLE_K:  0.8,    // engine inertia
};

// frame-rate independent easing
export const damp = (cur: number, target: number, k: number, dt: number) =>
  cur + (target - cur) * (1 - Math.exp(-k * dt));

export function stepFlight(f: Flight, dt: number) {
  const T = TUNING;

  // 1. attitude follows input, damped — never snaps
  f.pitch = damp(f.pitch, f.inPitch * 0.35, 3.0, dt);   // max ~20°
  f.roll  = damp(f.roll,  f.inRoll  * 0.60, 4.0, dt);   // max ~34°

  // 2. roll drives the turn — this is what makes it feel like flying
  f.heading += f.roll * T.TURN_GAIN * dt;

  // 3. throttle → speed, damped for engine inertia
  f.throttle = clamp(f.throttle + f.inThrottle * 0.4 * dt, 0, 1);
  const speedTarget = T.MIN_SPEED + f.throttle * (T.MAX_SPEED - T.MIN_SPEED);
  f.speed = damp(f.speed, speedTarget, T.THROTTLE_K, dt);

  // 4. vertical speed from pitch, scaled by energy
  const ratio = (f.speed - T.MIN_SPEED) / (T.MAX_SPEED - T.MIN_SPEED);
  f.vs = f.pitch * T.CLIMB_GAIN * (0.4 + 0.6 * ratio);

  // 5. integrate
  f.pos.x += Math.sin(f.heading) * f.speed * dt;
  f.pos.z += Math.cos(f.heading) * f.speed * dt;
  f.pos.y += f.vs * dt;
}
```

**Tuning is the job, not the maths.** Expose all seven via `leva`. Signs it's right:

- Small inputs give small, immediate response — no dead zone
- Releasing controls settles smoothly, doesn't snap level
- A steady descent holds without constant correction
- Turns feel heavy but not sluggish

The constants are **not** hard-coded in the end: the owner's Phase 1 call was
that sensitivity and speed are player preferences, so they ship as low/med/high
presets in `sim/presets.ts`. See `PROGRESS.md`. The rotary rewrite keeps that.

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

## Invisible corridor → the approach funnel

**Superseded by the helicopter pivot.** The replacement is the same idea in a
different shape, and it is not written yet:

- The approach runs down a **6° path to a hover point 30m above the pad**, not a
  3° glideslope to a 3km runway. Steeper because a helicopter can fly it and
  because it keeps the pad in view over the nose.
- Lateral slack narrows onto the **pad centre**, a ~15m target rather than a 45m
  wide, 3km long runway. Tighter target, but the aircraft can stop and correct,
  which a fixed-wing cannot.
- Below the hover point the funnel is **vertical**: descend, no lateral freedom
  worth speaking of, and the correction pushes toward the pad centre.
- The rule that matters carries over unchanged: **inside the funnel the
  correction is exactly zero**, so the player never feels it.

The fixed-wing corridor below is what `sim/corridor.ts` still implements.

```ts
// sim/corridor.ts — TO BE REPLACED
export function correct(f: Flight, rw: Runway, dt: number) {
  const dist = rw.z - f.pos.z;
  if (dist <= 0) return;

  const t = clamp(dist / 6000, 0, 1);
  const allowedLateral  = 40 + t * 760;                        // 800m → 40m
  const idealAlt        = dist * Math.tan(3 * Math.PI / 180);  // 3° glideslope
  const allowedVertical = 30 + t * 400;

  const dx = f.pos.x - rw.x;
  if (Math.abs(dx) > allowedLateral) {
    const push = Math.min((Math.abs(dx) - allowedLateral) / allowedLateral, 1) * 0.25;
    f.heading = damp(f.heading, Math.atan2(-dx, dist), push, dt);
  }

  const dy = f.pos.y - idealAlt;
  if (Math.abs(dy) > allowedVertical) {
    const push = Math.min((Math.abs(dy) - allowedVertical) / allowedVertical, 1) * 0.3;
    f.pitch = damp(f.pitch, dy > 0 ? -0.12 : 0.12, push, dt);
  }
}
```

The correction scales with how far outside the corridor you are, so **inside it the
force is literally zero** and the player feels nothing. It only bites when they're
about to lose the runway.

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
  f.inThrottle = bit('ShiftLeft') - bit('ControlLeft');
}
```

The five keys survive the pivot unchanged; only their meaning moves, and
`sim/input.ts` needs no edit at all — `inPitch`, `inRoll` and `inThrottle` are
read as cyclic and collective instead.

**Context action** — one key that is always correct:

```ts
export function contextAction(f: Flight, phase: Phase) {
  if (phase === 'briefing')                              return { label: 'START' };
  if (!f.onGround && f.pos.y > 400 &&  f.gearDown)       return { label: 'GEAR UP' };
  if (!f.onGround && f.pos.y < 800 && !f.gearDown)       return { label: 'GEAR DOWN' };
  if (f.onGround && f.speed < 5)                         return { label: 'OPEN CHAPTER' };
  return null;
}
```

HUD shows `SPACE — GEAR DOWN` only when an action exists; the ATC line reinforces it.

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

The verdict bands and their register stay exactly as below — dry ATC, no jokes,
and no fail state. `R` still rewinds.

```ts
// sim/grading.ts — TO BE REPLACED
export function grade(f: Flight, rw: Runway) {
  const fpm           = Math.abs(f.vs) * 196.85;
  const centreline    = Math.abs(f.pos.x - rw.x);
  const fromThreshold = f.pos.z - rw.z;
  const flared        = f.pitch > 0.02;

  let score = 100;
  score -= Math.max(0, fpm - 100) * 0.08;
  score -= centreline * 1.5;
  score -= Math.abs(fromThreshold - 300) * 0.03;
  if (!flared) score -= 15;

  return { score: clamp(Math.round(score), 0, 100), fpm, centreline, fromThreshold, flared };
}
```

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
