import { useEffect, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import type { Group, Material, Mesh } from 'three';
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

/**
 * The perimeter safety net (`pad.ts`'s `toori_1`) is 46,845 triangles on its
 * own — nearly a third of everything the pad costs — for a chain-link fence
 * modelled as literal wire geometry instead of an alpha-mapped plane. It is
 * present in every view, world geometry rather than something a camera angle
 * can cull, and it pushed the cheapest possible frame (the cockpit seat, crew
 * already hidden) to 172,916 triangles against a 150k ceiling before any
 * exterior view was even in play.
 *
 * Matched by material name, not node name (`Object_10` in the current export)
 * — glTF node names shift if the asset pipeline ever re-runs; the material
 * name is what `pad.ts`'s own measurements are keyed to and is stable.
 *
 * Deviation from TECHNICAL.md, recorded per CLAUDE.md rule 6: the doc assumes
 * geometry this size gets decimated in Blender. Nobody has Blender in this
 * loop, so runtime culling is the fix available — cutting a decorative fence
 * nobody stands beside costs nothing anyone will notice from the seat.
 */
const NET_MATERIAL = 'toori_1';

export function Helipad() {
  const root = useRef<Group>(null);
  const { scene } = useGLTF(MODEL, DRACO);

  useEffect(() => {
    if (root.current) fitModel(root.current, WIDTH);

    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as Material | Material[];
      const name = Array.isArray(mat) ? mat[0]?.name : mat?.name;
      if (name === NET_MATERIAL) mesh.visible = false;
    });
  }, [scene]);

  return (
    <group ref={root}>
      <primitive object={scene} />
    </group>
  );
}

useGLTF.preload(MODEL, DRACO);
