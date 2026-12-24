import { BufferGeometry, Color, CylinderGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { hex, MeshBuilder, type Paint } from './meshKit';

/**
 * The shape of the aircraft. Our own design, in metres: skids at y = 0, nose toward -Z,
 * +X to the pilot's right. `views.ts` and the cabin are measured in the same space.
 *
 * The hull is one surface, `hull(s, a)`: `s` runs nose to tail, `a` from the top centre
 * line round to the belly. Windows are cells of that surface left open, with the same cells
 * handed to the glass, so glazing, frame and cabin lining cannot fail to line up.
 */

/** Stations down the hull: s, centre height, half width, height above and below it, rake. */
const STATIONS: readonly (readonly number[])[] = [
  // s      yc    w     up    down  rake
  [-4.42, 1.10, 0.05, 0.04, 0.04, 0],
  [-4.34, 1.10, 0.27, 0.15, 0.16, 0],
  [-4.12, 1.11, 0.50, 0.31, 0.33, 0.02],
  [-3.74, 1.13, 0.71, 0.52, 0.48, 0.12],
  [-3.38, 1.14, 0.82, 1.24, 0.55, 0.56],
  [-3.0, 1.15, 0.87, 1.36, 0.58, 0.55],
  [-2.2, 1.15, 0.89, 1.42, 0.6, 0.35],
  [-0.9, 1.15, 0.89, 1.42, 0.6, 0],
  [0.2, 1.2, 0.82, 1.32, 0.56, 0],
  [1.1, 1.5, 0.6, 0.92, 0.5, 0],
  [2.0, 1.88, 0.31, 0.38, 0.33, 0],
  [3.2, 1.98, 0.21, 0.23, 0.22, 0],
  [4.95, 2.08, 0.15, 0.16, 0.16, 0],
];

/** Below 1 squares the section off: a cabin, not a tube. */
const SQUARE = 0.74;

/** Lines the windows follow. Angles from the top centre line. */
const POST = 0.016; // half the windscreen's centre post
const EAVE = 0.72; // top of the side windows
const SILL = 1.48; // bottom of every window
const WAIST = 1.62; // underside of the coloured band
const CHIN = 2.62; // lower edge of the windows at the pilot's feet
const RINGS: readonly [number, number][] = [
  [POST, 1], [EAVE, 7], [SILL, 6], [WAIST, 1], [CHIN, 7], [Math.PI, 3],
];
const COWL = -3.74;
const PILLAR_A: readonly [number, number] = [-3.38, -3.3];
const PILLAR_B: readonly [number, number] = [-2.3, -2.18];
const CHIN_FROM = -4.2;
const REAR_WINDOW_END = -1.1;
/** Everything ahead of this has an inside. */
const BULKHEAD = -0.9;
const CUTS: readonly [number, number][] = [
  [-4.34, 1], [CHIN_FROM, 2], [COWL, 5], [PILLAR_A[0], 7], [PILLAR_A[1], 1], [PILLAR_B[0], 6],
  [PILLAR_B[1], 1], [REAR_WINDOW_END, 5], [BULKHEAD, 1], [1.1, 9], [2.0, 6], [4.95, 5],
];
const LINING = 0.035; // m, hull thickness

const UPPER = '#30363c';
const STRIPE = '#7a2016';
const LOWER = '#0e1114';
const DARK = '#121518';
const METAL = '#5b6166';
const LINER = '#474e54';

/** Expands `[end, steps]` pairs into every line between them. */
function lines(start: number, spans: readonly (readonly [number, number])[]): number[] {
  const out = [start];
  for (const [end, steps] of spans) {
    const from = out[out.length - 1];
    for (let i = 1; i <= steps; i++) out.push(from + ((end - from) * i) / steps);
  }
  return out;
}

/** Catmull-Rom between stations, so the hull is fair rather than faceted. */
function station(s: number, column: number): number {
  const last = STATIONS.length - 1;
  let i = 0;
  while (i < last - 1 && s > STATIONS[i + 1][0]) i++;
  const at = (k: number) => STATIONS[Math.min(Math.max(k, 0), last)];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const span = c[0] - b[0];
  const t = Math.min(Math.max((s - b[0]) / span, 0), 1);
  const slope = (c2: readonly number[], a2: readonly number[]) =>
    ((c2[column] - a2[column]) / Math.max(c2[0] - a2[0], 1e-6)) * span;
  const m0 = slope(c, a);
  const m1 = slope(d, b);
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    (2 * t3 - 3 * t2 + 1) * b[column] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[column] + (t3 - t2) * m1
  );
}

function hull(s: number, a: number, side: number): Vector3 {
  const up = Math.cos(a);
  const y = station(s, 1) + Math.sign(up) * station(s, up > 0 ? 3 : 4) * Math.abs(up) ** SQUARE;
  const z = s + (up > 0 ? station(s, 5) * up * up : 0);
  return new Vector3(side * station(s, 2) * Math.max(Math.sin(a), 0) ** SQUARE, y, z);
}

function hullNormal(s: number, a: number, side: number): Vector3 {
  const e = 0.012;
  const ds = hull(s + e, a, side).sub(hull(s - e, a, side));
  const da = hull(s, Math.min(a + e, Math.PI), side).sub(hull(s, Math.max(a - e, 0), side));
  const n = side > 0 ? da.cross(ds) : ds.cross(da);
  // The section is square-shouldered, so on the centre line its two halves disagree.
  if (a < 1e-6 || a > Math.PI - 1e-6) n.x = 0;
  return n.normalize();
}

function isGlass(s: number, a: number): boolean {
  if (s > COWL && s < PILLAR_A[0]) return a > POST && a < SILL;
  if ((s > PILLAR_A[1] && s < PILLAR_B[0]) || (s > PILLAR_B[1] && s < REAR_WINDOW_END)) return a > EAVE && a < SILL;
  return false;
}
const isChin = (s: number, a: number) => s > CHIN_FROM && s < PILLAR_A[0] && a > WAIST && a < CHIN;
const isOpen = (s: number, a: number) => isGlass(s, a) || isChin(s, a);

export interface Airframe {
  /** Painted outside. */
  readonly hull: BufferGeometry;
  readonly lining: MeshBuilder;
  readonly glass: BufferGeometry;
}

export function buildAirframe(): Airframe {
  const outside = new MeshBuilder();
  const lining = new MeshBuilder();
  const glass = new MeshBuilder();
  const S = lines(STATIONS[0][0], CUTS);
  const A = lines(0, RINGS);
  const mid = (list: number[], i: number) => (list[i] + list[i + 1]) / 2;

  for (const side of [1, -1]) {
    for (let i = 0; i < S.length - 1; i++) {
      for (let j = 0; j < A.length - 1; j++) {
        const s = mid(S, i);
        const a = mid(A, j);
        // Anticlockwise from outside on the right; mirrored on the left.
        const ring: [number, number][] =
          side > 0
            ? [[S[i], A[j]], [S[i], A[j + 1]], [S[i + 1], A[j + 1]], [S[i + 1], A[j]]]
            : [[S[i + 1], A[j]], [S[i + 1], A[j + 1]], [S[i], A[j + 1]], [S[i], A[j]]];
        ring.reverse();
        const outer = ring.map(([u, v]) => hull(u, v, side));
        const normals = ring.map(([u, v]) => hullNormal(u, v, side));
        if (isOpen(s, a)) {
          glass.quad(outer, UPPER, normals);
          continue;
        }
        const paint = a < SILL ? UPPER : a < WAIST ? STRIPE : LOWER;
        outside.quad(outer, s < BULKHEAD && a < SILL && s > COWL ? DARK : paint, normals);
        if (s > BULKHEAD) continue;

        const inner = outer.map((p, k) => p.clone().addScaledVector(normals[k], -LINING));
        lining.quad([...inner].reverse(), cabinPaint(LINER), normals.map((n) => n.clone().negate()).reverse());
        // The thickness of the frame, wherever this cell borders an opening.
        for (let k = 0; k < 4; k++) {
          const next = (k + 1) % 4;
          const du = (ring[k][0] + ring[next][0]) / 2 - s;
          const dv = (ring[k][1] + ring[next][1]) / 2 - a;
          if (isOpen(s + du * 1.02, a + dv * 1.02)) {
            lining.quad([outer[next], outer[k], inner[k], inner[next]], DARK);
          }
        }
      }
    }
  }

  // The nose tapers to a point no cell quite reaches.
  lining.add(new SphereGeometry(0.21, 12, 8).translate(0, 1.1, -4.2), LINER);
  outside.box([0.09, 0.075, 0.02], [0, 1.1, -4.41], UPPER);

  addExterior(outside);
  return { hull: outside.build(), lining, glass: glass.build() };
}

/** Engine housing, tail, skids: everything bolted to the outside of the hull. */
function addExterior(b: MeshBuilder): void {
  // Engine housing: an ellipse swept over the cabin roof, faired at both ends.
  const steps = 14;
  const around = 12;
  const deck = (i: number, j: number) => {
    const t = i / steps;
    const swell = Math.sin(Math.PI * Math.min(t * 1.25, 1) ** 0.7 * (t < 0.8 ? 0.62 : 0.62 + (t - 0.8) * 1.9));
    const angle = (j / around) * Math.PI;
    return new Vector3(
      Math.cos(angle) * 0.56 * Math.max(swell, 0.02),
      2.3 - t * 0.28 + Math.sin(angle) ** 0.8 * 0.68 * Math.max(swell, 0.02),
      -1.75 + t * 3.55,
    );
  };
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < around; j++) {
      b.quad([deck(i, j), deck(i, j + 1), deck(i + 1, j + 1), deck(i + 1, j)].reverse(), i < 1 ? DARK : j < 2 || j > 9 ? STRIPE : UPPER);
    }
  }
  for (const side of [-1, 1]) {
    b.box([0.02, 0.2, 0.5], [side * 0.555, 2.5, -0.55], DARK); // intake
    b.tube([side * 0.24, 2.66, 0.7], [side * 0.36, 2.78, 1.45], 0.13, METAL, 12, 0.15); // exhaust
    b.tube([side * 0.36, 2.781, 1.452], [side * 0.361, 2.782, 1.458], 0.125, '#0b0d0e', 12);
  }
  // Mast and its fairing.
  b.tube([0, 2.75, -0.1], [0, 3.0, -0.1], 0.2, DARK, 14, 0.12);
  b.tube([0, 3.0, -0.1], [0, 3.2, -0.1], 0.07, METAL, 10);

  // Tail: shrouded fan, fin, stabiliser with end plates.
  const FAN = 0.56;
  b.add(new TorusGeometry(FAN, 0.1, 10, 28), LOWER, new Matrix4().makeRotationY(Math.PI / 2).setPosition(0, 2.1, 5.45));
  const plate = (points: readonly (readonly [number, number])[], x: number, t: number, paint: Paint) => {
    // A flat outline, given thickness `t` about x.
    const area = points.reduce((sum, [z, y], k) => sum + z * points[(k + 1) % 4][1] - points[(k + 1) % 4][0] * y, 0);
    if (area > 0) points = [...points].reverse();
    const right = points.map(([z, y]) => new Vector3(x + t / 2, y, z));
    const left = points.map(([z, y]) => new Vector3(x - t / 2, y, z));
    b.quad(right, paint);
    b.quad([...left].reverse(), paint);
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      b.quad([right[n], right[k], left[k], left[n]], paint);
    }
  };
  plate([[6.0, 2.55], [5.1, 2.55], [5.75, 3.55], [6.15, 3.55]], 0, 0.09, UPPER);
  plate([[6.02, 3.25], [5.56, 3.25], [5.76, 3.56], [6.16, 3.56]], 0, 0.096, STRIPE);
  plate([[5.85, 1.62], [5.2, 1.62], [5.45, 1.18], [5.8, 1.18]], 0, 0.07, LOWER);
  b.box([2.5, 0.05, 0.42], [0, 2.12, 4.15], UPPER);
  for (const x of [-1.25, 1.25]) {
    plate([[4.5, 1.8], [3.85, 1.8], [4.1, 2.62], [4.55, 2.62]], x, 0.045, STRIPE);
  }

  // Skids. Their underside is y = 0, which is what the flight model lands.
  for (const x of [-1, 1]) {
    b.tube([x, 0.05, -3.0], [x, 0.05, 0.9], 0.05, DARK, 10);
    b.tube([x, 0.05, -3.0], [x, 0.22, -3.42], 0.05, DARK, 10, 0.035);
    for (const z of [-2.35, 0.1]) {
      b.tube([x, 0.05, z], [x * 0.74, 0.62, z], 0.045, METAL, 8);
      b.tube([x * 0.74, 0.62, z], [0, 0.68, z], 0.045, METAL, 8);
    }
    b.box([0.22, 0.025, 1.3], [x * 0.93, 0.33, -2.75], DARK); // step
    b.tube([x * 0.86, 0.335, -2.35], [x, 0.05, -2.35], 0.03, METAL, 6);
  }
  b.tube([0.3, 0.6, -2.9], [0.3, 0.42, -2.9], 0.09, DARK, 12); // searchlight
  b.tube([-0.2, 0.62, -0.9], [-0.2, 0.36, -0.8], 0.015, DARK, 5); // aerial
}

/** Four blades and their hub, about the mast. Lies in the XZ plane at y = 0. */
export const ROTOR_RADIUS = 5.05; // m
export const ROTOR_AT = [0, 3.17, -0.1] as const; // m
export const FAN_AT = [0, 2.1, 5.45] as const; // m
export const FAN_RADIUS = 0.5; // m

export function buildRotor(): BufferGeometry {
  const b = new MeshBuilder();
  b.add(new CylinderGeometry(0.16, 0.2, 0.14, 14), METAL);
  for (let i = 0; i < 4; i++) {
    b.within([0, 0, 0], [0, (i * Math.PI) / 2, 0], () => {
      b.box([0.7, 0.07, 0.12], [0.45, 0, 0], METAL);
      b.box([ROTOR_RADIUS - 1.05, 0.03, 0.29], [0.7 + (ROTOR_RADIUS - 1.05) / 2, 0.01, 0.02], DARK, [0.09, 0, 0]);
      b.box([0.35, 0.034, 0.3], [ROTOR_RADIUS - 0.175, 0.01, 0.02], STRIPE, [0.09, 0, 0]);
    });
  }
  return b.build();
}

/** Shaded by height: down in the footwell there is less sky to be lit by. */
export const cabinPaint = (value: string): Paint => {
  const out = new Color();
  return (p) => out.copy(hex(value)).multiplyScalar(0.5 + 0.5 * Math.min(Math.max((p.y - 0.7) / 0.9, 0), 1));
};
