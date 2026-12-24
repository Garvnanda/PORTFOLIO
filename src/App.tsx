import { lazy, Suspense, useEffect, useRef, useSyncExternalStore } from 'react';
import { Canvas } from '@react-three/fiber';
import type { Mesh } from 'three';
import { RAILS } from './device';
import { CabinEnvironment } from './scene/CabinEnvironment';
import { CameraRig } from './scene/CameraRig';
import { ChapterCamera } from './scene/ChapterCamera';
import { Chevrons } from './scene/Chevrons';
import { Effects } from './scene/Effects';
import { Helicopter } from './scene/Helicopter';
import { QualityProbe, dprFor } from './scene/QualityProbe';
import { Screens } from './scene/Screens';
import { SEAT } from './scene/views';
import { TargetMarker } from './scene/TargetMarker';
import { WarmUp } from './scene/WarmUp';
import { WindowImage } from './scene/WindowImage';
import { World } from './scene/World';
import { applySensitivity, applySpeed } from './sim/presets';
import { useGame } from './store/useGame';
import { useSettings } from './store/useSettings';
import { Board } from './ui/Board';
import { Boot } from './ui/Boot';
import { Chapter } from './ui/Chapter';
import { HoverAid } from './ui/HoverAid';
import { Hud } from './ui/Hud';
import { Overhead } from './ui/Overhead';
import { Sound } from './ui/Sound';
import { ViewSwitcher } from './ui/ViewSwitcher';

// Behind a dynamic import so r3f-perf is not in the production bundle at all.
const DevTools = import.meta.env.DEV ? lazy(() => import('./ui/Dev')) : null;

// FOV is driven by speed in CameraRig; this is only the starting value.
// `far` has to clear the sky dome at 20km.
const CAMERA = { fov: 62, near: 0.1, far: 25000 };

// Opaque, so the browser can lay the canvas down without blending it with the page.
const GL = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' } as const;

const onResize = (changed: () => void) => {
  window.addEventListener('resize', changed);
  return () => window.removeEventListener('resize', changed);
};

/**
 * Asked before anything mounts. Left to find out for itself, the renderer fails inside
 * the canvas and the self-test above it waits forever for a cockpit that is not coming.
 */
const HAS_WEBGL = document.createElement('canvas').getContext('webgl2') !== null;

export default function App() {
  if (!HAS_WEBGL) throw new Error('WebGL 2 is not available'); // Caught by SimBoundary.
  const quality = useSettings((s) => s.quality);
  const autoTier = useGame((s) => s.autoTier);
  const sensitivity = useSettings((s) => s.sensitivity);
  const speed = useSettings((s) => s.speed);
  // The chapter tween needs the panel's world pose, so the ref crosses out of
  // the rig here rather than the tween hunting for it in the scene graph.
  const display = useRef<Mesh>(null);

  useEffect(() => applySensitivity(sensitivity), [sensitivity]);
  useEffect(() => applySpeed(speed), [speed]);

  // Phones start at the middle tier: they are fill-rate bound and their screens
  // are dense enough that nobody can tell.
  const tier = quality === 'auto' ? (RAILS && autoTier === 'high' ? 'medium' : autoTier) : quality;

  // Subscribed to the window, because the ceiling is on pixels and not on the ratio.
  const dpr = useSyncExternalStore(onResize, () => dprFor(tier));

  return (
    <>
      <Canvas
        dpr={dpr}
        camera={CAMERA}
        flat
        // The post stack ends in a full-screen quad, so the canvas's own MSAA and
        // depth buffer would be tens of megabytes that nothing ever draws into.
        gl={GL}
        // Clicking away from the display puts the visitor back in the seat.
        onPointerMissed={() => {
          const game = useGame.getState();
          if (game.phase === 'chapter') game.setPhase('landed');
        }}
      >
        {DevTools && (
          <Suspense fallback={null}>
            <DevTools />
          </Suspense>
        )}
        <CabinEnvironment />
        <World />
        <Chevrons />
        <TargetMarker />
        <CameraRig>
          {/* Drawn about its own centre; this puts the pilot's eye on the rig's origin. */}
          <group position={[-SEAT.x, -SEAT.y, -SEAT.z]}>
            <Helicopter />
            <Screens display={display} />
          </group>
          <WindowImage />
        </CameraRig>
        <ChapterCamera panel={display} />
        <WarmUp />
        <QualityProbe />
        <Effects />
      </Canvas>
      <Sound />
      <Boot />
      <Hud />
      <Chapter />
      <HoverAid />
      <ViewSwitcher />
      <Board />
      <Overhead />
    </>
  );
}
