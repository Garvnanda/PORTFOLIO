import { useEffect, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import type { Group } from 'three';
import { fitModel } from './fitModel';

/**
 * The landing site: a heliport pad, CC-BY-4.0 by ahmagh2e on Sketchfab.
 *
 * This replaces the 3km runway, its approach lighting and its taxiways with one
 * asset — the largest scope saving in the helicopter pivot, bigger than the
 * aircraft swap itself. See docs/PROGRESS.md.
 */
const MODEL = '/models/helipad.glb';
const DRACO = '/draco/gltf/';

/** Pad structure across its widest point, railings included. */
const WIDTH = 30; // m

export function Helipad() {
  const root = useRef<Group>(null);
  const { scene } = useGLTF(MODEL, DRACO);

  useEffect(() => {
    if (root.current) fitModel(root.current, WIDTH);
  }, [scene]);

  return (
    <group ref={root}>
      <primitive object={scene} />
    </group>
  );
}

useGLTF.preload(MODEL, DRACO);
