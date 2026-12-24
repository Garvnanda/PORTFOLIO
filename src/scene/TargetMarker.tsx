import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, type Mesh, type MeshBasicMaterial, type RingGeometry } from 'three';
import { idealAltitude } from '../sim/approach';
import { PAD } from '../sim/pad';
import { flight } from '../sim/state';
import { atmosphere } from './atmosphere';

/**
 * The magenta TARGET marker: where the aircraft should be shortly, on the
 * centreline and on the glideslope. Chase it and the approach flies itself.
 *
 * Magenta is not decoration — it is what every real flight display uses for the
 * commanded state, as opposed to green for the actual one.
 */

/**
 * How far ahead of the aircraft the marker sits. Far enough to aim at, scaled
 * down with the approach — 900m of lead on a 1.4km approach would put the
 * marker behind the pad for most of the flight.
 */
const LEAD = 260; // m

const SIZE = 12; // m

/** Stops being useful once the aircraft is inside the hover, not the pad. */
const HIDE_WITHIN = 110; // m
const FADE_FROM = 230; // m
const OPACITY = 0.75;

export function TargetMarker() {
  const mesh = useRef<Mesh<RingGeometry, MeshBasicMaterial>>(null);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;

    const dist = Math.max(flight.distToPad - LEAD, 0);
    m.position.set(PAD.x, idealAltitude(PAD, dist), PAD.z - dist);
    // It stops moving away once the aircraft is inside LEAD, and grew into a hoop across
    // the windscreen. Shrinking with distance holds it at the size it has always looked.
    m.scale.setScalar(Math.min(1, Math.max(flight.distToPad, 1) / LEAD));
    m.material.opacity = OPACITY * Math.min(1, Math.max(0, (flight.distToPad - HIDE_WITHIN) / (FADE_FROM - HIDE_WITHIN)));
    // Hidden near the pad — at that point you are landing, not aiming.
    // In cloud it would be the only thing on screen, pointing at nothing yet.
    m.visible = flight.distToPad > HIDE_WITHIN && atmosphere.haze.value < 0.5;
  });

  return (
    <mesh ref={mesh} frustumCulled={false}>
      <ringGeometry args={[SIZE * 0.91, SIZE, 4]} />
      {/* DoubleSide: a ring faces +Z, and the approach comes from -Z — as
          FrontSide the marker is culled for the entire approach. */}
      <meshBasicMaterial
        color="#ff5cf0"
        toneMapped={false}
        // Symbology, not scenery: pad 3's fog is exactly when it is needed.
        fog={false}
        transparent
        opacity={OPACITY}
        side={DoubleSide}
      />
    </mesh>
  );
}
