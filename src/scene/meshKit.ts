import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * How everything solid in this project is made: primitives and hand-written faces, each
 * with a colour, collected into one geometry. One builder is one draw call, however many
 * parts go in, and there is no file to download, decode or fit.
 *
 * Runs at start-up only. Nothing here is for the frame loop.
 */
export type Vec3 = readonly [number, number, number];
export type Paint = string | ((position: Vector3, normal: Vector3) => Color);

const _matrix = new Matrix4();
const _quat = new Quaternion();
const _scale = new Vector3();
const _p = new Vector3();
const _n = new Vector3();
const UP = new Vector3(0, 1, 0);

export class MeshBuilder {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly index: number[] = [];
  private readonly frames: Matrix4[] = [new Matrix4()];

  /** Everything `work` adds is placed relative to `at`, turned by `rot`. Nests. */
  within(at: Vec3, rot: Vec3, work: () => void, scale = 1): void {
    const local = new Matrix4().compose(
      new Vector3(...at),
      new Quaternion().setFromEuler(new Euler(...rot)),
      new Vector3(scale, scale, scale),
    );
    this.frames.push(this.frame.clone().multiply(local));
    work();
    this.frames.pop();
  }

  private get frame(): Matrix4 {
    return this.frames[this.frames.length - 1];
  }

  private vertex(p: Vector3, n: Vector3, paint: Paint): number {
    const c = typeof paint === 'string' ? hex(paint) : paint(p, n);
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.color.push(c.r, c.g, c.b);
    return this.position.length / 3 - 1;
  }

  /** Any three geometry. Disposes it: the builder is where its data lives now. */
  add(geometry: BufferGeometry, paint: Paint, local?: Matrix4): void {
    _matrix.copy(this.frame);
    if (local) _matrix.multiply(local);
    const pos = geometry.getAttribute('position');
    const nor = geometry.getAttribute('normal');
    const first = this.position.length / 3;
    for (let i = 0; i < pos.count; i++) {
      _p.fromBufferAttribute(pos, i).applyMatrix4(_matrix);
      _n.fromBufferAttribute(nor, i).transformDirection(_matrix);
      this.vertex(_p, _n, paint);
    }
    const count = geometry.index?.count ?? pos.count;
    for (let i = 0; i < count; i++) this.index.push(first + (geometry.index?.getX(i) ?? i));
    geometry.dispose();
  }

  box(size: Vec3, at: Vec3, paint: Paint, rot: Vec3 = [0, 0, 0]): void {
    const local = new Matrix4().compose(
      new Vector3(...at),
      _quat.setFromEuler(new Euler(...rot)),
      _scale.set(1, 1, 1),
    );
    this.add(new BoxGeometry(...size), paint, local);
  }

  /** A box with its edges taken off. A dead-sharp edge is what gives a render away. */
  round(size: Vec3, at: Vec3, paint: Paint, rot: Vec3 = [0, 0, 0]): void {
    const local = new Matrix4().compose(new Vector3(...at), _quat.setFromEuler(new Euler(...rot)), _scale.set(1, 1, 1));
    this.add(new RoundedBoxGeometry(...size, 2, Math.min(...size) * 0.28), paint, local);
  }

  /** A round bar from one point to another; `end` tapers it. One of three or four sides is seen from too far away for its ends to need closing. */
  tube(from: Vec3, to: Vec3, radius: number, paint: Paint, sides = 8, end = radius): void {
    const a = new Vector3(...from);
    const b = new Vector3(...to);
    const along = b.clone().sub(a);
    const length = along.length();
    const local = new Matrix4().compose(
      a.add(b).multiplyScalar(0.5),
      _quat.setFromUnitVectors(UP, along.normalize()),
      _scale.set(1, 1, 1),
    );
    this.add(new CylinderGeometry(end, radius, length, sides, 1, sides < 5), paint, local);
  }

  /** Four corners, anticlockwise from the front. Without `normals` it is shaded flat. */
  quad(corners: readonly Vector3[], paint: Paint, normals?: readonly Vector3[]): void {
    const flat = new Vector3()
      .subVectors(corners[2], corners[0])
      .cross(new Vector3().subVectors(corners[3], corners[1]))
      .normalize();
    const first = this.position.length / 3;
    corners.forEach((c, i) => {
      _p.copy(c).applyMatrix4(this.frame);
      _n.copy(normals?.[i] ?? flat).transformDirection(this.frame);
      this.vertex(_p, _n, paint);
    });
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.color, 3));
    g.setIndex(this.index);
    return g;
  }
}

const colours = new Map<string, Color>();
export function hex(value: string): Color {
  let c = colours.get(value);
  if (!c) colours.set(value, (c = new Color(value)));
  return c;
}

/** Deterministic, so the world matches on every load. */
export function hash(n: number): number {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}
