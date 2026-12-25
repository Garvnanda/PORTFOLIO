import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { Canvas, type GLProps } from '@react-three/fiber';
import { WebGLRenderer } from 'three';
import { RAILS } from './device';
import { showHour } from './palette';
import { CabinEnvironment } from './scene/CabinEnvironment';
import { CameraRig } from './scene/CameraRig';
import { Effects } from './scene/Effects';
import { Helicopter } from './scene/Helicopter';
import { QualityProbe, dprFor } from './scene/QualityProbe';
import { Displays } from './scene/Displays';
import { PlaceNames } from './scene/PlaceNames';
import { SEAT } from './scene/views';
import { WarmUp } from './scene/WarmUp';
import { World } from './scene/World';
import { applySensitivity, applySpeed } from './sim/presets';
import { goLive } from './store/useCockpit';
import { useGame } from './store/useGame';
import { useSettings } from './store/useSettings';
import { Bar } from './ui/Bar';
import { Boot } from './ui/Boot';
import { ControlTip } from './ui/ControlTip';
import { HoverAid } from './ui/HoverAid';
import { Hud } from './ui/Hud';
import { Narrator } from './ui/Narrator';
import { Page } from './ui/Page';
import { Places } from './ui/Places';
import { Sound } from './ui/Sound';
import { Tour } from './ui/Tour';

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
  const [refused, setRefused] = useState<unknown>(null);
  if (refused) throw refused; // Also caught by SimBoundary.
  // The browser can say yes above and no here, if its graphics process has just restarted.
  // Thrown inside the canvas the error goes nowhere, so it is carried out to where it counts.
  const renderer = useCallback<Extract<GLProps, (...args: never[]) => unknown>>((defaults) => {
    try {
      return new WebGLRenderer({ ...defaults, ...GL });
    } catch (error) {
      setRefused(error);
      throw error;
    }
  }, []);
  const quality = useSettings((s) => s.quality);
  const autoTier = useGame((s) => s.autoTier);
  const sensitivity = useSettings((s) => s.sensitivity);
  const speed = useSettings((s) => s.speed);

  useEffect(() => applySensitivity(sensitivity), [sensitivity]);
  useEffect(() => applySpeed(speed), [speed]);
  // All of it is in the colours of the hour.
  const time = useSettings((s) => s.time);
  useEffect(() => showHour(time), [time]);
  // Somebody who left it on LIVE finds the sky as it is now, not as it was.
  useEffect(() => void (useSettings.getState().live && goLive(true)), []);

  // Phones start at the middle tier: they are fill-rate bound and their screens
  // are dense enough that nobody can tell.
  const tier = quality === 'auto' ? (RAILS && autoTier === 'high' ? 'medium' : autoTier) : quality;

  // Subscribed to the window, because the ceiling is on pixels and not on the ratio.
  // Without a city to draw there is time for all the pixels, and the big letters show every one.
  const inside = useGame((s) => s.phase === 'boot');
  const dpr = useSyncExternalStore(onResize, () => dprFor(inside && quality === 'auto' ? 'high' : tier));

  return (
    <>
      <Canvas
        dpr={dpr}
        // `runFrames` does it, at an even pace: see `QualityProbe`.
        frameloop="never"
        camera={CAMERA}
        flat
        // The post stack ends in a full-screen quad, so the canvas's own MSAA and
        // depth buffer would be tens of megabytes that nothing ever draws into.
        gl={renderer}
        // Clicking on the city closes the page in front of it.
        onPointerMissed={() => {
          useGame.getState().close();
        }}
      >
        {DevTools && (
          <Suspense fallback={null}>
            <DevTools />
          </Suspense>
        )}
        <CabinEnvironment />
        <World />
        <CameraRig>
          {/* Drawn about its own centre; this puts the pilot's eye on the rig's origin. */}
          <group position={[-SEAT.x, -SEAT.y, -SEAT.z]}>
            <Suspense fallback={null}>
              <Helicopter />
            </Suspense>
            <Displays />
          </group>
        </CameraRig>
        <PlaceNames />
        <WarmUp />
        <QualityProbe />
        <Effects />
      </Canvas>
      <Sound />
      <Narrator />
      <Boot />
      <Places />
      <Hud />
      <ControlTip />
      <Page />
      <HoverAid />
      <Tour />
      <Bar />
    </>
  );
}
