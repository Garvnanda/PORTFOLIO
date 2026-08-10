import { RUNWAY } from '../sim/runway';

/**
 * The grey box. Phase 1 art direction is deliberately nothing: a ground plane,
 * a white rectangle to aim at, and enough fog to place a horizon. If this stops
 * being ugly before the flight model feels right, something has gone wrong.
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
      <fog attach="fog" args={[HORIZON, 2000, 16000]} />

      {/* Flat, unlit, no material work. `flat` on the Canvas keeps it honest. */}
      <mesh rotation-x={-Math.PI / 2} position-y={RUNWAY.elevation}>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshBasicMaterial color={GROUND} />
      </mesh>

      {showGrid && (
        <gridHelper
          args={[GROUND_SIZE, GRID_DIVISIONS, '#5a6470', '#545b64']}
          position-y={RUNWAY.elevation + 0.05}
        />
      )}

      <Runway />
    </>
  );
}

/** A white rectangle. That is the whole brief. */
function Runway() {
  return (
    <mesh
      position={[RUNWAY.x, RUNWAY.elevation + 0.1, RUNWAY.z + RUNWAY.length / 2]}
      rotation-x={-Math.PI / 2}
    >
      <planeGeometry args={[RUNWAY.halfWidth * 2, RUNWAY.length]} />
      <meshBasicMaterial color="#e8ebee" />
    </mesh>
  );
}
