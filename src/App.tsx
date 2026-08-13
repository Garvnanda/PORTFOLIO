import { Canvas } from '@react-three/fiber';
import { CameraRig } from './scene/CameraRig';
import { Chevrons } from './scene/Chevrons';
import { TargetMarker } from './scene/TargetMarker';
import { World } from './scene/World';
import { Dev, DevPerf } from './ui/Dev';
import { Hud } from './ui/Hud';
import { TuningPanel } from './ui/TuningPanel';
import { useDevControls } from './ui/useDevControls';

/*
 * PARKED, NOT DELETED — 2026-08-12.
 *
 * The code-built cockpit and the FMS chapter display are commented out while a
 * downloadable Spitfire cockpit is brought in to replace them. Every file they
 * live in is untouched on disk; restoring them is uncommenting the imports
 * below and the three JSX lines further down, and setting `VIEW_PITCH` in
 * CameraRig.tsx back to 12°.
 *
 * The Sketchfab M.S.406 iframe that briefly sat here has been removed: it cost
 * half the framerate (48fps median, 24fps p95) and its scene's own ground plane
 * covered the runway on final. See docs/PROGRESS.md.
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
        // No lighting model yet — everything is meshBasicMaterial, so there is
        // no tone mapping worth doing. Phase 3 revisits this.
        flat
      >
        <DevPerf />
        <World showGrid={showGrid} />
        <Chevrons />
        <TargetMarker />
        <CameraRig>
          {/* <Cockpit /> */}
          {/* <Fms ref={fms} /> */}
        </CameraRig>
        {/* <ChapterCamera panel={fms} /> */}
      </Canvas>
      <Hud />
    </>
  );
}
