import { useEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  InstancedMesh,
  Matrix4,
  Object3D,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BUILDINGS,
  COLORS,
  FENCE,
  FENCE_POST,
  LAMPS,
  PREFABS,
  TREES,
  type Placement,
  type TerrainMaterial,
} from './terrainParts';

/**
 * Scenery around pad 1: buildings, a lamp/fence ring, and trees.
 *
 * Buildings, lamps and the fence never move, so they are merged by material
 * at mount — one draw call per material, same pattern as `Cockpit.tsx`, and
 * one fewer indirection than instancing buys nothing for geometry this small.
 * Trees are the one thing genuinely repeated at volume (~200), so they use
 * `InstancedMesh` per TECHNICAL.md's instancing rule — set once here, never
 * in the frame loop, since nothing about a tree ever animates.
 */

const PLACEMENTS: readonly Placement[] = [...BUILDINGS, ...LAMPS];
const PREFAB_MAP = new Map(PREFABS.map((p) => [p.id, p]));

/** Reused while building the merges. Module scope so no loop below allocates. */
const _matrix = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _euler = new Euler();
const _scale = new Vector3();

function primGeometry(shape: 'box' | 'cone' | 'cylinder', size: readonly [number, number, number]): BufferGeometry {
  if (shape === 'cone') return new ConeGeometry(size[0], size[1], size[2]);
  if (shape === 'cylinder') return new CylinderGeometry(size[0], size[0], size[1], size[2]);
  return new BoxGeometry(size[0], size[1], size[2]);
}

/** All static (non-tree) geometry for one material, merged into a single mesh. */
function buildMaterial(mat: TerrainMaterial): BufferGeometry | null {
  const geometries: BufferGeometry[] = [];

  for (const placement of PLACEMENTS) {
    const prefab = PREFAB_MAP.get(placement.prefab);
    if (!prefab) continue;
    for (const prim of prefab.prims) {
      if (prim.mat !== mat) continue;
      const g = primGeometry(prim.shape, prim.size);

      // The prim's own place inside the prefab, then the prefab instance's
      // placement in the world, composed on top of it.
      _pos.set(prim.pos[0], prim.pos[1], prim.pos[2]);
      _euler.set(0, prim.rotY ?? 0, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      g.applyMatrix4(_matrix.compose(_pos, _quat, _scale));

      _pos.set(placement.x, 0, placement.z);
      _euler.set(0, placement.rotY, 0);
      _quat.setFromEuler(_euler);
      _scale.setScalar(placement.scale);
      g.applyMatrix4(_matrix.compose(_pos, _quat, _scale));

      geometries.push(g);
    }
  }

  if (mat === 'fence') {
    for (const post of FENCE) {
      const g = new BoxGeometry(FENCE_POST[0], FENCE_POST[1], FENCE_POST[2]);
      _pos.set(post.x, FENCE_POST[1] / 2, post.z);
      _quat.identity();
      _scale.set(1, 1, 1);
      g.applyMatrix4(_matrix.compose(_pos, _quat, _scale));
      geometries.push(g);
    }
  }

  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries);
  // The sources have served their purpose; the merge copied their attributes.
  for (const g of geometries) g.dispose();
  return merged;
}

const MATERIALS = Object.keys(COLORS) as TerrainMaterial[];
/** Trees use their own two instanced meshes, not the static merge above. */
const STATIC_MATERIALS = MATERIALS.filter((m) => m !== 'trunk' && m !== 'foliage');

const TRUNK_SIZE: readonly [number, number, number] = [0.35, 4, 6];
const FOLIAGE_SIZE: readonly [number, number, number] = [2.4, 5, 7];
const FOLIAGE_Y = 5.5; // m — sits above the trunk

export function Terrain() {
  const trunkMesh = useRef<InstancedMesh>(null);
  const foliageMesh = useRef<InstancedMesh>(null);
  const group = useRef<Group>(null);

  const merged = useMemo(() => STATIC_MATERIALS.map((mat) => [mat, buildMaterial(mat)] as const), []);

  // Instance matrices are set once — trees never move, so this is mount-time
  // work, not frame-loop work, and the boundary checker only looks inside
  // useFrame bodies anyway.
  useEffect(() => {
    const trunk = trunkMesh.current;
    const foliage = foliageMesh.current;
    if (!trunk || !foliage) return;

    const dummy = new Object3D();
    for (let i = 0; i < TREES.length; i++) {
      const t = TREES[i];
      dummy.position.set(t.x, TRUNK_SIZE[1] / 2, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunk.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, FOLIAGE_Y, t.z);
      dummy.updateMatrix();
      foliage.setMatrixAt(i, dummy.matrix);
    }
    trunk.instanceMatrix.needsUpdate = true;
    foliage.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <group ref={group}>
      {merged.map(([mat, geometry]) =>
        geometry === null ? null : (
          <mesh key={mat} geometry={geometry}>
            <meshLambertMaterial color={COLORS[mat]} />
          </mesh>
        ),
      )}

      <instancedMesh ref={trunkMesh} args={[undefined, undefined, TREES.length]} frustumCulled={false}>
        <cylinderGeometry args={[TRUNK_SIZE[0], TRUNK_SIZE[0] * 1.3, TRUNK_SIZE[1], TRUNK_SIZE[2]]} />
        <meshLambertMaterial color={COLORS.trunk} />
      </instancedMesh>
      <instancedMesh ref={foliageMesh} args={[undefined, undefined, TREES.length]} frustumCulled={false}>
        <coneGeometry args={[FOLIAGE_SIZE[0], FOLIAGE_SIZE[1], FOLIAGE_SIZE[2]]} />
        <meshLambertMaterial color={COLORS.foliage} />
      </instancedMesh>
    </group>
  );
}
