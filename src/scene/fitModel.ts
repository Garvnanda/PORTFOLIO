import { Box3, Matrix4, Vector3, type Mesh, type Object3D } from 'three';

/** Mount-time scratch. Never touched from the frame loop. */
const _box = new Box3();
const _meshBox = new Box3();
const _size = new Vector3();
const _centre = new Vector3();
const _toParent = new Matrix4();
const _meshToParent = new Matrix4();

/**
 * Measures `object` and everything under it, in the space of `object.parent`.
 *
 * DO NOT replace this with `Box3.setFromObject`. That looks like the obvious
 * one-liner and it is silently wrong for this model:
 *
 *   `Box3.expandByObject` prefers `Mesh.boundingBox` when a mesh has one, and
 *   `SkinnedMesh.computeBoundingBox` builds that box from `getVertexPosition`,
 *   which walks the *bone world matrices*. For `bindMode: 'attached'` the
 *   mesh's own world transform is only cancelled out while it still matches
 *   `bindMatrixInverse` — i.e. while the aircraft is at the origin. Fly the rig
 *   out to the approach start and the "local" box comes back carrying the
 *   aircraft's world position: measured 5,025 m deep instead of the EC135's
 *   real ~12 m. `fitModel` then scales the aircraft down by ~87x and parks it
 *   six metres behind the pilot's eye, so the cockpit vanishes entirely.
 *
 *   Worse, that box is *cached* on first use, so whether the aircraft appears
 *   depends on a race between the GLTF resolving and the first physics step —
 *   which is why it rendered on some loads and not others.
 *
 * Reading `geometry.boundingBox` through the node matrices instead never
 * consults the skeleton, so nothing world-dependent can leak in and the result
 * is the same whenever it runs.
 *
 * ponytail: this ignores skinning, so it measures the *bind* pose. True for the
 * EC135 (only the two rotor bones are ever driven, and they turn in place). A
 * future model with a real deformation rig would need the skinned path — take
 * it by measuring once, before the model is parented to a moving rig.
 */
function measureInParentSpace(object: Object3D, out: Box3): void {
  object.updateWorldMatrix(true, true);

  _toParent.identity();
  if (object.parent) _toParent.copy(object.parent.matrixWorld).invert();

  out.makeEmpty();
  object.traverse((child) => {
    const geometry = (child as Partial<Mesh>).geometry;
    if (!geometry) return;
    if (geometry.boundingBox === null) geometry.computeBoundingBox();
    const bounds = geometry.boundingBox;
    if (bounds === null) return;

    // Straight into parent space rather than world-then-parent: an AABB
    // re-bounds every time it passes through a rotation, and doing it once
    // keeps the box tight.
    _meshToParent.multiplyMatrices(_toParent, child.matrixWorld);
    _meshBox.copy(bounds).applyMatrix4(_meshToParent);
    out.union(_meshBox);
  });
}

/**
 * Scales a downloaded model so its longest horizontal dimension is `metres`,
 * and drops it so its lowest point sits at y = 0 with its footprint centred.
 *
 * Sketchfab exports carry whatever unit the original artist worked in — the
 * EC135 arrives in centimetres, 830 units below its own origin. Reading a
 * scale factor off the file and hard-coding it means re-deriving it every time
 * a model is swapped; measuring the bounding box instead is two lines and
 * cannot go stale.
 *
 * Returns the model's height in metres after fitting, which is what a caller
 * needs to stand something on top of it.
 */
export function fitModel(object: Object3D, metres: number): number {
  object.scale.setScalar(1);
  object.position.set(0, 0, 0);

  measureInParentSpace(object, _box);
  _box.getSize(_size);

  object.scale.setScalar(metres / Math.max(_size.x, _size.z));

  measureInParentSpace(object, _box);
  _box.getSize(_size);
  _box.getCenter(_centre);
  object.position.set(-_centre.x, -_box.min.y, -_centre.z);

  return _size.y;
}
