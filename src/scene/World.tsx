import { Suspense } from 'react';
import { PAD } from '../sim/pad';
import { Helipad } from './Helipad';
import { HORIZON, Sky } from './Sky';
import { Terrain } from './Terrain';

/**
 * The white rectangle is gone. It stood in for a 3km runway and the aircraft
 * now lands on a 7m circle, so the stand-in has been replaced by the real
 * asset — `helipad.glb` is the one piece of art in here, and it is the target
 * itself rather than scenery around it.
 *
 * The flat `<color attach="background">` Phase 1 shipped with is gone too —
 * `Sky.tsx` replaces it with a gradient dome. Ground stays a flat, unlit
 * plane; that half of the Phase 1 grey box is still honest until the terrain
 * kit lands.
 */
const GROUND = '#4a5058';

const GROUND_SIZE = 40000; // m
/** Grid squares give the eye something to measure speed and height against. */
const GRID_DIVISIONS = 200;

export function World({ showGrid }: { showGrid: boolean }) {
  return (
    <>
      <Sky />
      {/* Fog colour comes from Sky.tsx's own horizon constant, not a second
          copy of it here — the two have to match exactly or the 6km
          draw-distance cut stops reading as atmosphere and starts reading as
          a wall. Tighter than the runway version's 2km-16km: the whole
          approach is now 1.4km long, so a fog that only starts biting at 2km
          never appears. */}
      <fog attach="fog" args={[HORIZON, 600, 6000]} />

      {/* Flat, unlit, no material work. `flat` on the Canvas keeps it honest. */}
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshBasicMaterial color={GROUND} />
      </mesh>

      {showGrid && <gridHelper args={[GROUND_SIZE, GRID_DIVISIONS, '#5a6470', '#545b64']} />}

      <Suspense fallback={null}>
        <group position={[PAD.x, 0, PAD.z]}>
          <Helipad />
        </group>
      </Suspense>

      {/* The terrain kit: buildings, trees and pad-edge dressing. Real
          Kenney GLB models as of 2026-09-02 (see scene/terrainParts.ts) —
          `useGLTF` suspends while they load, so this needs its own boundary
          now. Missing this was a real bug: without it, the suspend from
          `Terrain`'s `useGLTF` calls has no ancestor to catch it and
          bubbles further up the tree than intended. */}
      <Suspense fallback={null}>
        <group position={[PAD.x, 0, PAD.z]}>
          <Terrain />
        </group>
      </Suspense>
    </>
  );
}
