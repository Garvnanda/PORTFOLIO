import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { CabinEnvironment } from './scene/CabinEnvironment';
import { CameraRig } from './scene/CameraRig';
import { Chevrons } from './scene/Chevrons';
import { Effects } from './scene/Effects';
import { Helicopter } from './scene/Helicopter';
import { SEAT, VIEWS } from './scene/views';
import { TargetMarker } from './scene/TargetMarker';
import { World } from './scene/World';
import { AIRCRAFT_CREDIT } from './content/credits';
import { useGame } from './store/useGame';
import { Dev, DevPerf } from './ui/Dev';
import { Hud } from './ui/Hud';
import { TuningPanel } from './ui/TuningPanel';
import { ViewSwitcher } from './ui/ViewSwitcher';
import { useDevControls } from './ui/useDevControls';

/*
 * PARKED, NOT DELETED — 2026-08-12.
 *
 * The code-built cockpit and the FMS chapter display are commented out — the
 * project has since pivoted to a downloaded EC135 model (2026-08-15, see
 * docs/PROGRESS.md, "Decision: the helicopter pivot"), which is what now rides
 * in CameraRig below. Restoring the code-built cockpit means uncommenting the
 * imports below and the two JSX lines further down, removing `<Helicopter>`,
 * and setting `VIEW_PITCH` in CameraRig.tsx back to 12°.
 *
 * Note that scene/ChapterCamera.tsx is deliberately NOT commented out at the
 * module level: CameraRig imports `cameraOwnership` from it. With the component
 * unrendered, `tweening` stays false and CameraRig simply keeps the camera.
 */
// import { useRef } from 'react';
// import type { Mesh } from 'three';
// import { ChapterCamera } from './scene/ChapterCamera';
// import { Cockpit } from './scene/Cockpit';
// import { Fms } from './scene/Fms';

// Cap at 1.5 — beyond that the fragment cost buys nothing a player can see.
// See TECHNICAL.md "Performance budget".
const MAX_DPR = 1.5;

// FOV is driven by speed in CameraRig; this is only the starting value.
// `far` has to clear the fog cut at 16km.
const CAMERA = { fov: 62, near: 0.1, far: 25000 };

export default function App() {
  const { showGrid } = useDevControls();
  // Discrete — three times a session at most, which is exactly what the store
  // is for. The frame loop reads it through `getState()`, not this.
  const view = useGame((s) => s.view);
  // The chapter tween needs the panel's world pose, so the ref crosses out of
  // the rig here rather than the tween hunting for it in the scene graph.
  // const fms = useRef<Mesh>(null);

  return (
    <>
      <Dev />
      <TuningPanel />
      <Canvas
        dpr={[1, MAX_DPR]}
        camera={CAMERA}
        // World geometry is still unlit meshBasicMaterial (Phase 1 grey box).
        // These lights exist only for the EC135's PBR materials — placeholder
        // until Phase 3's real lighting pass, same as `?demo=heli`.
        flat
      >
        <DevPerf />
        <CabinEnvironment />
        <hemisphereLight args={['#cfe0ee', '#4d5158', 2.2]} />
        <directionalLight position={[600, 800, 400]} intensity={2.6} />
        {/* The cabin roof shades the panel from both of the above, and a dark
            grey instrument panel under a sky-blue hemisphere reads as black.
            An ambient term is the only fill that costs no draw call and casts
            no shadow — see the budget in CLAUDE.md. Placeholder until the
            Phase 3 lighting pass and the lightmap bake. */}
        <ambientLight intensity={1.1} />
        <World showGrid={showGrid} />
        <Chevrons />
        <TargetMarker />
        <CameraRig>
          {/* The model is authored around its own footprint centre; this
              offset is what makes the pilot's seat — not the fuselage
              centreline — line up with the rig's origin (the eye). */}
          <Suspense fallback={null}>
            <group position={[-SEAT.x, -SEAT.y, -SEAT.z]}>
              {/* The crew figures are right in an exterior view and impossible
                  in the seat, where the pilot's own head would be rendered
                  around the camera. */}
              <Helicopter showCrew={VIEWS[view].crew} />
            </group>
          </Suspense>
          {/* <Fms ref={fms} /> */}
        </CameraRig>
        {/* <ChapterCamera panel={fms} /> */}
        <Effects />
      </Canvas>
      <Hud />
      <ViewSwitcher />
      {/* CC-BY: the EC135 requires this credit wherever it's shown. Only the
          aircraft — the pad model doesn't render in this route yet. */}
      <footer className="credits">
        <a href={AIRCRAFT_CREDIT.url} target="_blank" rel="noreferrer">
          {AIRCRAFT_CREDIT.title}
        </a>{' '}
        by {AIRCRAFT_CREDIT.author} — {AIRCRAFT_CREDIT.licence}
      </footer>
    </>
  );
}
