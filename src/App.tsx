import { Canvas } from '@react-three/fiber';
import { CameraRig } from './scene/CameraRig';
import { World } from './scene/World';
import { Dev, DevPerf } from './ui/Dev';
import { TuningPanel } from './ui/TuningPanel';
import { useDevControls } from './ui/useDevControls';

// Cap at 1.5 — beyond that the fragment cost buys nothing a player can see.
// See TECHNICAL.md "Performance budget".
const MAX_DPR = 1.5;

// FOV is driven by speed in CameraRig; this is only the starting value.
// `far` has to clear the fog cut at 16km.
const CAMERA = { fov: 62, near: 1, far: 25000 };

export default function App() {
  const { showGrid } = useDevControls();

  return (
    <>
      <Dev />
      <TuningPanel />
      <Canvas
        dpr={[1, MAX_DPR]}
        camera={CAMERA}
        // No lighting model in Phase 1 — everything is meshBasicMaterial, so
        // there is no tone mapping worth doing.
        flat
      >
        <DevPerf />
        <World showGrid={showGrid} />
        <CameraRig />
      </Canvas>
    </>
  );
}
