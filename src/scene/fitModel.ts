import { Box3, Matrix4, Vector3, type Object3D } from 'three';

/** Mount-time scratch. Never touched from the frame loop. */
const _box = new Box3();
const _size = new Vector3();
const _centre = new Vector3();
const _parentInverse = new Matrix4();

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
 * `Box3.setFromObject` measures in world space, but `object.position` is a
 * local property, interpreted in the *parent's* space — so the box has to be
 * carried back into that space before it's used to set position. Skipping
 * that step works fine under a plain translation (the parent's rotation is
 * identity, so world space and parent space coincide) and silently breaks the
 * moment this sits under a rotated parent, which is exactly what happens once
 * the model is a child of the flight rig instead of a static demo scene.
 *
 * Returns the model's height in metres after fitting, which is what a caller
 * needs to stand something on top of it.
 */
export function fitModel(object: Object3D, metres: number): number {
  object.scale.setScalar(1);
  object.position.set(0, 0, 0);
  object.updateWorldMatrix(true, true);

  _parentInverse.identity();
  if (object.parent) _parentInverse.copy(object.parent.matrixWorld).invert();

  _box.setFromObject(object);
  _box.applyMatrix4(_parentInverse);
  _box.getSize(_size);

  const scale = metres / Math.max(_size.x, _size.z);
  object.scale.setScalar(scale);
  object.updateWorldMatrix(true, true);

  _box.setFromObject(object);
  _box.applyMatrix4(_parentInverse);
  _box.getSize(_size);
  _box.getCenter(_centre);
  object.position.set(-_centre.x, -_box.min.y, -_centre.z);

  return _size.y;
}
