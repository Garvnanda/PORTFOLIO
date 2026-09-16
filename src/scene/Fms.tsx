import { forwardRef } from 'react';
import { Html } from '@react-three/drei';
import type { Mesh } from 'three';
import { Chapter } from '../ui/Chapter';
import { useGame } from '../store/useGame';

/**
 * The flight display the chapters render on.
 *
 * Real DOM projected into the scene via `<Html transform>`: the text stays
 * selectable, styleable, crisp at any zoom, and reachable by a screen reader —
 * none of which is true of text baked into a texture.
 *
 * Anchored to the EC135's own instrument panel — mounted as a **direct child
 * of `CameraRig`**, in the rig's own local frame (origin at the pilot's eye,
 * the same frame `scene/views.ts`'s view offsets live in), same as before.
 * How it's measured changed completely 2026-09-02 — see `FMS_ANCHOR` below.
 */

/**
 * Panel size in metres.
 *
 * **Fixed 2026-09-02** — the first pass (0.12 x 0.09, guessed to match the
 * EC135's actual small MFD bezel) measured 50x36 CSS pixels at the reading
 * view's own camera pose, confirmed via `getBoundingClientRect()`. Nothing
 * at that size is readable; the chapter would open onto a smudge. Restored
 * to the old code-built cockpit's proportions instead — a size this project
 * already used at the same `READ_DISTANCE` (`ChapterCamera.tsx`) and never
 * had a legibility complaint about. It reads as a somewhat larger MFD than
 * the real EC135's than in the "on the dash, not being read" state, which
 * is the smaller cost: legibility is the one thing this display exists for.
 */
const PANEL_W = 0.24;
const PANEL_H = 0.17;

/** The DOM is authored at this pixel size, then scaled to the panel's metres. */
const DOM_W = 520;
const DOM_H = 380;

/**
 * drei's `transform` mode applies its own pixel-to-world ratio on top of
 * `scale`, so the naive `metres / pixels` lands the page microscopically small.
 * Calibrated by measurement: at `scale = PANEL_W / DOM_W` the content rendered
 * 8px wide against a panel of ~215px, giving a ratio of ~27.
 *
 * Recheck this if drei is upgraded — it is the kind of internal that moves.
 */
const DREI_TRANSFORM_RATIO = 32;
const DOM_SCALE = (PANEL_W / DOM_W) * DREI_TRANSFORM_RATIO;

/**
 * **Re-measured 2026-09-02** — the previous anchor (`[0.679, -0.399,
 * -1.269]`) was wrong by about 0.6m in depth, and that's what "a stale
 * random screen" was: a display floating well forward of where the real
 * panel actually sits, self-consistent with its own camera maths but never
 * actually anchored to the dashboard.
 *
 * That version was measured by raycasting `Object_11` / `EC135_Glass_Mat`
 * through a *live camera* against a screenshot. Root cause of the error:
 * `EC135_Glass_Mat` turns out to be the **windshield and side windows**,
 * not the instrument screens — every "glass" island it has is curved and
 * 0.5-1.7m deep, nothing flat and small like a display. The individual
 * screens are baked texture on `EC135_CockpitButtons_Mat` instead (visible
 * directly in `assets-src/ec135/x/textures/EC135_CockpitButtons_Mat_baseColor.png`
 * — a grid of lit blue-grey rectangles with a scratch overlay, next to the
 * knob and dial textures), which the live-camera approach never targeted.
 *
 * This time measured **offline, directly against the source glTF's real
 * geometry** — no browser needed, which also sidesteps the Chrome
 * automation outage that blocked verification the first time around.
 * `assets-src/ec135/x/scene.gltf` loaded via `@gltf-transform/core`'s
 * `NodeIO`; every triangle on `EC135_CockpitButtons_Mat` walked with its
 * full node-transform chain composed by hand (glTF has no DOM, so this is
 * the same matrix math the browser would do, just run once against the
 * file); `fitModel.ts`'s own two-pass scale/centre algorithm re-implemented
 * exactly, so the result lands in the same "aircraft space" `SEAT` and
 * `scene/views.ts` are already measured in; then every triangle whose
 * centroid falls in the instrument-cluster's own bounding volume (23,379
 * of them — most of the material) averaged for position and face normal.
 * Not one exact screen's quad — the average of the whole cluster, deliberately:
 * an individual screen's UV island turned out too fiddly to isolate reliably
 * blind, and "roughly centred in the panel, facing the right way" beats
 * "precisely on one bezel, in the wrong place" if only one is achievable
 * without eyes on the result. Reads as flush with the panel now rather than
 * floating in front of it — screenshot-correct if it still isn't, the same
 * way every other cockpit measurement in this project ultimately got
 * corrected once someone could actually look at it.
 */
export const FMS_ANCHOR: [number, number, number] = [0.35, -0.24, -0.66];

/** Derived from the same measurement's averaged face normal (rig-local
 * [~0, 0.30, 0.95] — the panel tilts back and up toward the pilot), decomposed
 * into an X/Y Euler pair. Coincidentally close to the old pure-X-rake guess
 * (-18°, 0, 0) — the rotation was never the wrong part; see `FMS_ANCHOR`. */
export const FMS_TILT: [number, number, number] = [-17.5 * (Math.PI / 180), -0.3 * (Math.PI / 180), 0];

/**
 * Backing colour, matched to the EC135's own glass rather than plain black.
 *
 * **Fixed 2026-09-02** — owner's words: "the chapter screen appearing all
 * the time... it is appearing like a black dot or square" and "instead of a
 * very different black screen for chapter, i want the cockpit's screen to
 * act like this." Two separate things, both real:
 *
 * 1. This mesh used to render every phase — `briefing`, `flying`, all of
 *    it — because nothing gated it. A flat near-black rectangle sitting on
 *    the dash mid-flight, in every view, reads exactly as "a stray black
 *    square." Now it only mounts once there is something to show: landed
 *    (the score preview) or reading a chapter.
 * 2. The backing colour was `#0b1014`, near-black — correct for the old
 *    code-built cockpit's *unlit* displays, wrong next to the EC135's real
 *    glass, which reads as a lit blue-grey, not a hole. Retinted to sit in
 *    that family instead of standing apart from it.
 */
const SCREEN_COLOR = '#26333c';

export const Fms = forwardRef<Mesh>(function Fms(_props, ref) {
  // landed or chapter: score preview standby vs. reading. Anything else —
  // briefing, flying — there is nothing to show and no dash-mounted display
  // has any business rendering.
  const show = useGame((s) => s.phase === 'landed' || s.phase === 'chapter');

  return (
    <mesh ref={ref} position={FMS_ANCHOR} rotation={FMS_TILT} visible={show}>
      <planeGeometry args={[PANEL_W, PANEL_H]} />
      <meshBasicMaterial color={SCREEN_COLOR} toneMapped={false} />
      {/*
        NO `occlude` — see "Fixed: occlude raycasting the whole scene every
        frame" in PROGRESS.md, 2026-09-02. Bare `occlude={true}` (what this
        used to say) makes drei's Html raycast `[scene]` — every triangle in
        it — on every single frame, unconditionally, because `transform`
        forces that check to run regardless of camera movement. Harmless
        against the old ~1,400-triangle code-built cockpit this was written
        for; a real, measurable frame-time cost once it started raycasting
        the 100k+-triangle EC135 plus the terrain kit. It also explains the
        chapter appearing not to open at all from some approaches: this
        panel's pose is still a first-pass, unverified estimate (see
        `FMS_ANCHOR`/`FMS_TILT` above), and if it sits even slightly behind
        the real dashboard surface, that same raycast hides the whole
        display — `el.style.display = 'none'` — with nothing in the console
        to say why. The panel sits flush with the dashboard and the reading
        view parks the camera 0.42m directly in front of it (`READ_DISTANCE`
        in `ChapterCamera.tsx`), so nothing else is expected to occlude it.
        `Html` has no `visible` prop of its own — it is only ever mounted at
        all while `show` is true, which is what actually keeps the DOM node
        (and the `<Chapter>` React tree under it) out of existence otherwise.
      */}
      {show && (
        <Html
          transform
          scale={DOM_SCALE}
          position={[0, 0, 0.002]}
          style={{ width: `${DOM_W}px`, height: `${DOM_H}px` }}
        >
          <Chapter />
        </Html>
      )}
    </mesh>
  );
});
