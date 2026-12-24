import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  Object3D,
  type BufferGeometry,
  type InstancedMesh,
  type MeshBasicMaterial,
} from 'three';
import { idealAltitude } from '../sim/approach';
import { APPROACH_LENGTH, PAD } from '../sim/pad';
import { flight } from '../sim/state';
import { atmosphere } from './atmosphere';

/**
 * Guidance chevrons: a ladder of gates down the glideslope, showing where to be
 * rather than flying for you.
 *
 * The ladder spans the whole approach, which means the aircraft starts *inside*
 * it — a gate a few metres from the eye fills the screen with a green wall. So
 * gates outside a window ahead of the aircraft are scaled to nothing. They are
 * still one instanced draw call either way; only the matrices change.
 */

/** Number of gates down the approach. */
const GATES = 12;
/** Each gate is two angled bars forming a V. */
const BARS_PER_GATE = 2;
const COUNT = GATES * BARS_PER_GATE;

/**
 * Every distance here shrank with the approach. The runway version spanned
 * 400m-6km and was sized against a 45m-wide strip; the pad approach is 1.6km
 * end to end and ends on a 7m circle, so gates that size would be a wall.
 */
const NEAREST = 120; // m from the pad
const BAR_LENGTH = 12; // m
const BAR_THICKNESS = 0.4; // m
const BAR_ANGLE = 0.45; // rad, the V's half-spread
const BAR_SPREAD = 11; // m between the two bars' centres

/** Gates nearer than this are already behind the eye in any useful sense. */
const HIDE_WITHIN = 90; // m
/** Gates beyond this are too small to read and just add visual noise. */
const HIDE_BEYOND = 1800; // m
/** Gates fade in over this distance rather than popping into existence. */
const FADE_OVER = 120; // m

const OPACITY = 0.55;
const ON_TRACK = new Color('#39d98a');
const OFF_TRACK = new Color('#ffb020');

/** Deviation at which the colour has fully gone over to amber. */
const WARN_AT = 0.8;

// Gate positions, computed once. The glideslope does not move.
const gateY = new Float32Array(GATES);
const gateZ = new Float32Array(GATES);
for (let gate = 0; gate < GATES; gate++) {
  const t = gate / (GATES - 1);
  const dist = NEAREST + t * (APPROACH_LENGTH - NEAREST);
  gateZ[gate] = PAD.z - dist;
  gateY[gate] = idealAltitude(PAD, dist);
}

// Hoisted: used every frame, allocated never.
const _dummy = new Object3D();
const _color = new Color();

export function Chevrons() {
  const mesh = useRef<InstancedMesh<BufferGeometry, MeshBasicMaterial>>(null);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;

    for (let gate = 0; gate < GATES; gate++) {
      const ahead = gateZ[gate] - flight.pos.z;
      // Ramp in from nothing at HIDE_WITHIN to full size a fade later.
      let scale = 0;
      if (ahead > HIDE_WITHIN && ahead < HIDE_BEYOND) {
        scale = Math.min((ahead - HIDE_WITHIN) / FADE_OVER, 1);
      }

      for (let side = 0; side < BARS_PER_GATE; side++) {
        const sign = side === 0 ? -1 : 1;
        _dummy.position.set(PAD.x + sign * BAR_SPREAD, gateY[gate], gateZ[gate]);
        // Angled inward, so the pair reads as a chevron pointing at the
        // centreline rather than as two floating sticks.
        _dummy.rotation.set(0, 0, sign * BAR_ANGLE);
        _dummy.scale.setScalar(scale);
        _dummy.updateMatrix();
        m.setMatrixAt(gate * BARS_PER_GATE + side, _dummy.matrix);
      }
    }
    m.instanceMatrix.needsUpdate = true;

    // One colour write per frame for the whole ladder.
    const t = Math.min(flight.funnelDev / WARN_AT, 1);
    _color.copy(ON_TRACK).lerp(OFF_TRACK, t);
    m.material.color.copy(_color);
    m.material.opacity = OPACITY * (1 - atmosphere.haze.value);
  });

  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <boxGeometry args={[BAR_LENGTH, BAR_THICKNESS, BAR_THICKNESS]} />
      {/* No fog: like the TARGET marker, this is symbology rather than scenery. */}
      <meshBasicMaterial toneMapped={false} fog={false} transparent opacity={OPACITY} />
    </instancedMesh>
  );
}
