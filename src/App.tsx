import { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import type { Mesh } from 'three';
import { CameraRig } from './scene/CameraRig';
import { ChapterCamera } from './scene/ChapterCamera';
import { Chevrons } from './scene/Chevrons';
import { Cockpit } from './scene/Cockpit';
import { Fms } from './scene/Fms';
import { TargetMarker } from './scene/TargetMarker';
import { World } from './scene/World';
import { Dev, DevPerf } from './ui/Dev';
import { Hud } from './ui/Hud';
import { TuningPanel } from './ui/TuningPanel';
import { useDevControls } from './ui/useDevControls';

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
  const fms = useRef<Mesh>(null);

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
          <Cockpit />
          <Fms ref={fms} />
        </CameraRig>
        <ChapterCamera panel={fms} />
      </Canvas>
      <Hud />
    </>
  );
}
