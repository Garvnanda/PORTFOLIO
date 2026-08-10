import { Canvas } from '@react-three/fiber';
import { Dev, DevPerf } from './ui/Dev';
import { useDevControls } from './ui/useDevControls';

// Cap at 1.5 — beyond that the fragment cost buys nothing a player can see.
// See TECHNICAL.md "Performance budget".
const MAX_DPR = 1.5;

// Phase 1 replaces this with the seat position from CameraRig.
const CAMERA = { position: [0, 12, 30] as [number, number, number], fov: 62 };

export default function App() {
  const { showGrid } = useDevControls();

  return (
    <>
      <Dev />
      <Canvas
        dpr={[1, MAX_DPR]}
        camera={CAMERA}
        // Phase 0 is a grey box with no lighting model yet; flat is honest.
        flat
      >
        <DevPerf />
        {showGrid && <gridHelper args={[2000, 100, '#5a6470', '#2c3238']} />}
      </Canvas>
    </>
  );
}
