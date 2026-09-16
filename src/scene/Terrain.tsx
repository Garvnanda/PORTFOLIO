import { useEffect, useMemo, useRef } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  BoxGeometry,
  CylinderGeometry,
  InstancedMesh,
  Matrix4,
  Object3D,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
  type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  BUILDING_FILES,
  BUILDINGS,
  FENCE_COLOR,
  FENCE_COUNT,
  FENCE_POST,
  FENCE_RADIUS,
  LAMP_COLOR,
  LAMP_COUNT,
  LAMP_RADIUS,
  TREE_FILES,
  TREES,
  type TreeInstance,
} from './terrainParts';

/**
 * Scenery around pad 1: real, textured Kenney models (CC0) for buildings and
 * trees — replacing the code-built primitive kit per the owner's call,
 * 2026-09-02. See `terrainParts.ts` for the licensing/sourcing note.
 *
 * Each placed instance is its own `<primitive>` clone, not merged into one
 * mesh. That is a deliberate correction from the old primitive kit, which
 * merged everything into one material-keyed mesh spanning the whole ~900m
 * scatter — cheap in triangle count, but its bounding sphere spanned the
 * entire kit, so it drew in full every frame regardless of camera position
 * (see PROGRESS.md, "known ceiling"). Individual objects get Three's normal
 * per-object frustum culling for free, which is the more direct fix for a
 * scene this size than continuing to hand-optimise a merge.
 *
 * The lamp/fence ring is the one thing still merged by material, same
 * reasoning as before: it never moves, it's simple untextured boxes, and a
 * ring 24-27m across is nowhere near big enough for the always-drawn
 * trade-off above to matter.
 */

const TREE_PATH = (file: string) => `/models/terrain/trees/${file}.glb`;
const BUILDING_PATH = (file: string) => `/models/terrain/buildings/${file}.glb`;

/**
 * Both kits share one internal unit scale across their own variants
 * (confirmed by measuring several — see PROGRESS.md). Picked so the
 * resulting real-world sizes read as background trees and small houses:
 * trees land at roughly 5-8m tall, buildings at roughly 4-7m tall with
 * 6-10m footprints.
 */
const TREE_SCALE = 4.5;
const BUILDING_SCALE = 5.5;

/** Kenney's tree base sits 0.05 units below its own origin; compensated so
 * trunks meet the ground instead of sinking into it. */
const TREE_Y_OFFSET = 0.05 * TREE_SCALE;

const TREE_PATHS = TREE_FILES.map(TREE_PATH);
const BUILDING_PATHS = BUILDING_FILES.map(BUILDING_PATH);

/** One mesh found inside a template model, with its own transform relative
 * to that model's root (Kenney's trees are trunk + foliage as two separate
 * meshes, each a different material, not one combined mesh). */
interface MeshPart {
  geometry: BufferGeometry;
  material: Material;
  localMatrix: Matrix4;
}

/** Walks a freshly-loaded (not yet parented) GLTF scene and collects every
 * mesh in it, each with the transform it carries relative to that scene's
 * own root. Safe to call on the scene straight out of `useGLTF` — before
 * it's mounted anywhere, its own matrixWorld is identity, so a mesh's
 * matrixWorld here *is* its local-to-model transform. */
function collectMeshParts(scene: Object3D): MeshPart[] {
  scene.updateWorldMatrix(true, true);
  const parts: MeshPart[] = [];
  scene.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    parts.push({ geometry: mesh.geometry, material, localMatrix: mesh.matrixWorld.clone() });
  });
  return parts;
}

/** Mount-time scratch for building instance matrices. Never touched from the frame loop. */
const _dummy = new Object3D();
const _partMatrix = new Matrix4();

/**
 * All instances of one tree TYPE, one `InstancedMesh` per mesh part (trunk,
 * foliage, ...) found in that type's model — not one `<primitive>` per
 * placed tree. ~85 trees as individual objects would be ~85 draw calls on
 * their own; grouped this way it's a handful (one or two per type), which is
 * what keeps the terrain kit's total draw calls inside the 100 ceiling.
 * Trees are cheap enough per-triangle that always drawing a type's full
 * placement (this mesh's own bounding sphere spans wherever that type
 * landed, same "always drawn" trade-off `Chevrons.tsx` already accepts) costs
 * nothing worth chasing — see PROGRESS.md for the arithmetic.
 */
function TreeTypeGroup({ scene, placements }: { scene: Object3D; placements: readonly TreeInstance[] }) {
  const parts = useMemo(() => collectMeshParts(scene), [scene]);
  const refs = useRef<(InstancedMesh | null)[]>([]);

  useEffect(() => {
    for (let p = 0; p < parts.length; p++) {
      const mesh = refs.current[p];
      if (!mesh) continue;
      for (let i = 0; i < placements.length; i++) {
        const t = placements[i];
        _dummy.position.set(t.x, TREE_Y_OFFSET, t.z);
        _dummy.rotation.set(0, t.rotY, 0);
        _dummy.scale.setScalar(t.scale * TREE_SCALE);
        _dummy.updateMatrix();
        // The part's own offset inside the model, then the placement on top.
        _partMatrix.multiplyMatrices(_dummy.matrix, parts[p].localMatrix);
        mesh.setMatrixAt(i, _partMatrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }, [parts, placements]);

  if (placements.length === 0) return null;

  return (
    <>
      {parts.map((part, p) => (
        <instancedMesh
          key={p}
          ref={(el) => {
            refs.current[p] = el;
          }}
          args={[part.geometry, part.material, placements.length]}
          frustumCulled={false}
        />
      ))}
    </>
  );
}

function TreeInstances() {
  // One hook call with an array of paths — drei's useGLTF supports this
  // directly, which is what keeps this Rules-of-Hooks-compliant rather than
  // calling the hook once per file in a loop.
  const models = useGLTF(TREE_PATHS);

  const byType = useMemo(() => {
    const groups: TreeInstance[][] = TREE_FILES.map(() => []);
    for (const t of TREES) {
      const idx = TREE_FILES.indexOf(t.file as (typeof TREE_FILES)[number]);
      groups[idx].push(t);
    }
    return groups;
  }, []);

  return (
    <>
      {TREE_FILES.map((file, i) => (
        <TreeTypeGroup key={file} scene={models[i].scene} placements={byType[i]} />
      ))}
    </>
  );
}

function BuildingInstances() {
  const models = useGLTF(BUILDING_PATHS);

  const instances = useMemo(
    () =>
      BUILDINGS.map((b) => {
        const modelIndex = BUILDING_FILES.indexOf(b.file as (typeof BUILDING_FILES)[number]);
        return { b, scene: models[modelIndex].scene.clone(true) };
      }),
    [models],
  );

  return (
    <>
      {instances.map(({ b, scene }, i) => (
        <primitive
          key={i}
          object={scene}
          position={[b.x, 0, b.z]}
          rotation={[0, b.rotY, 0]}
          scale={b.scale * BUILDING_SCALE}
        />
      ))}
    </>
  );
}

for (const file of TREE_FILES) useGLTF.preload(TREE_PATH(file));
for (const file of BUILDING_FILES) useGLTF.preload(BUILDING_PATH(file));

/** Reused while building the lamp/fence merge. Module scope, no per-frame cost. */
const _matrix = new Matrix4();
const _pos = new Vector3();
const _quat = new Quaternion();
const _scale = new Vector3(1, 1, 1);

function buildRing(): { fence: BufferGeometry; lampPost: BufferGeometry; lampHead: BufferGeometry } {
  const fenceParts: BufferGeometry[] = [];
  for (let i = 0; i < FENCE_COUNT; i++) {
    const a = (i / FENCE_COUNT) * Math.PI * 2;
    const g = new BoxGeometry(FENCE_POST[0], FENCE_POST[1], FENCE_POST[2]);
    _pos.set(Math.sin(a) * FENCE_RADIUS, FENCE_POST[1] / 2, Math.cos(a) * FENCE_RADIUS);
    _quat.identity();
    g.applyMatrix4(_matrix.compose(_pos, _quat, _scale));
    fenceParts.push(g);
  }
  const fence = mergeGeometries(fenceParts);
  for (const g of fenceParts) g.dispose();

  const postParts: BufferGeometry[] = [];
  const headParts: BufferGeometry[] = [];
  for (let i = 0; i < LAMP_COUNT; i++) {
    const a = (i / LAMP_COUNT) * Math.PI * 2;
    const x = Math.sin(a) * LAMP_RADIUS;
    const z = Math.cos(a) * LAMP_RADIUS;

    const post = new CylinderGeometry(0.15, 0.15, 3.2, 6);
    _pos.set(x, 1.6, z);
    _quat.identity();
    post.applyMatrix4(_matrix.compose(_pos, _quat, _scale));
    postParts.push(post);

    const head = new BoxGeometry(0.4, 0.3, 0.4);
    _pos.set(x, 3.35, z);
    head.applyMatrix4(_matrix.compose(_pos, _quat, _scale));
    headParts.push(head);
  }
  const lampPost = mergeGeometries(postParts);
  const lampHead = mergeGeometries(headParts);
  for (const g of postParts) g.dispose();
  for (const g of headParts) g.dispose();

  return { fence, lampPost, lampHead };
}

function LampFenceRing() {
  const built = useMemo(buildRing, []);
  return (
    <>
      <mesh geometry={built.fence}>
        <meshLambertMaterial color={FENCE_COLOR} />
      </mesh>
      <mesh geometry={built.lampPost}>
        <meshLambertMaterial color={LAMP_COLOR} />
      </mesh>
      <mesh geometry={built.lampHead}>
        <meshLambertMaterial color={LAMP_COLOR} />
      </mesh>
    </>
  );
}

export function Terrain() {
  return (
    <group>
      <TreeInstances />
      <BuildingInstances />
      <LampFenceRing />
    </group>
  );
}
