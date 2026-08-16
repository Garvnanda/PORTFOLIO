import { Suspense } from 'react';
import { PAD } from '../sim/pad';
import { Helipad } from './Helipad';

/**
 * The grey box, minus the runway. Phase 1 art direction is deliberately
 * nothing: a ground plane and enough fog to place a horizon.
 *
 * The white rectangle is gone. It stood in for a 3km runway and the aircraft
 * now lands on a 7m circle, so the stand-in has been replaced by the real
 * asset — `helipad.glb` is the one piece of art in here, and it is the target
 * itself rather than scenery around it.
 */

/** Fog and background share a colour, so the draw-distance cut is invisible. */
const HORIZON = '#8e9aa6';
const GROUND = '#4a5058';

const GROUND_SIZE = 40000; // m
/** Grid squares give the eye something to measure speed and height against. */
const GRID_DIVISIONS = 200;

export function World({ showGrid }: { showGrid: boolean }) {
  return (
    <>
      <color attach="background" args={[HORIZON]} />
      {/* Tighter than the runway version's 2km-16km. The whole approach is now
          1.4km long, so a fog that only starts biting at 2km never appears. */}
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
    </>
  );
}
