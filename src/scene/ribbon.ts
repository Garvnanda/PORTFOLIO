import {
  BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, DoubleSide, LinearMipmapLinearFilter, Mesh, Raycaster, ShaderMaterial, Sphere, SRGBColorSpace, Vector2, Vector3,
  type Camera,
} from 'three';
import { reducedMotion } from '../device';
import { cardOf } from '../palette';
import { damp } from '../sim/flightModel';
import { SHOWN_SKILLS } from '../content/portfolio';

/**
 * What it is all made with, a skill to a card, on a band that comes up from far off on the right,
 * goes by behind the aircraft and out past whoever looks. Each can be clicked. The corners are worked
 * out here and not in a shader, so that what is clicked is what is seen.
 */
const CARD = { w: 3.38, h: 2.0 } as const; // m
const PITCH = 3.63; // m, from one to the next
/**
 * It turns up small behind the tail and leaves large under the name, and its top keeps much the same
 * distance from the name all the way.
 */
const PATH = new CatmullRomCurve3([
  new Vector3(25, 5.0, -44), new Vector3(15, 0.4, -36), new Vector3(6.5, -0.9, -30.5), new Vector3(0, -0.75, -28.5), new Vector3(-5.6, -0.45, -24.5), new Vector3(-9.2, -0.6, -19), new Vector3(-11.5, -0.4, -11),
]);
/** m over the middle of the window, on average, as it would be at the distance the aircraft is at. */
export const RIBBON_TOP = 0.28;
const LONG = PATH.getLength(); // m
const STEPS = 240;
const TABLE = new Float32Array((STEPS + 1) * 3);
PATH.getSpacedPoints(STEPS).forEach((p, i) => p.toArray(TABLE, i * 3));

const SHOWN = SHOWN_SKILLS.map((name, i) => ({ name, colours: cardOf(i, SHOWN_SKILLS.length) }));
/** Twice round, or the first would be gone before the last is there. */
const CARDS = SHOWN.length * Math.max(1, Math.ceil((LONG + PITCH) / (PITCH * SHOWN.length)));
const ROUND = CARDS * PITCH; // m
const BENDS = 10; // in a card

const CRUISE = 0.85; // m/s
const RUSH = 13; // m/s
let speed: number = CRUISE;
let travel = 0; // m
/** m, how much of it is still to come, and how much has gone. */
let behind = LONG;
let past = 0;
let on = true;
let clock = 0; // s
export const over = { card: -1 };

/** It streams in, or what there is of it runs out. */
export function unroll(is: boolean, afresh = !on): void {
  if (is && afresh) {
    behind = LONG;
    past = 0;
  }
  on = is;
}
/** The aircraft is off, and the band with it for as long. */
export function rush(): void {
  speed = RUSH;
}

// --- What is on them

const CELL = { w: 640, h: 380 } as const;
const COLUMNS = 3;
const EDGE = 0.014; // of a cell
const ROWS = Math.ceil(SHOWN.length / COLUMNS);
const FACE = "'Segoe UI Variable Display', 'Segoe UI', Frutiger, 'Avenir Next', 'Helvetica Neue', Arial, sans-serif";

function printed(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = CELL.w * COLUMNS;
  canvas.height = CELL.h * ROWS;
  const ctx = canvas.getContext('2d')!;
  const ROOM = CELL.w - 96;
  const size = 96;
  SHOWN.forEach(({ name, colours: [paper, ink] }, i) => {
    ctx.save();
    ctx.translate((i % COLUMNS) * CELL.w, Math.floor(i / COLUMNS) * CELL.h);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, CELL.w, CELL.h);
    ctx.fillStyle = ink;
    ctx.textBaseline = 'alphabetic';
    ctx.font = `800 ${size}px ${FACE}`;
    ctx.textAlign = 'center';
    // As wide as it comes, and only a long one is squeezed.
    ctx.fillText(name, CELL.w / 2, CELL.h / 2 + size * 0.34, ROOM);
    ctx.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return texture;
}

const GEOMETRY = new BufferGeometry();
const corners = new BufferAttribute(new Float32Array(CARDS * (BENDS + 1) * 2 * 3), 3);
GEOMETRY.setAttribute('position', corners);
{
  const uv: number[] = [];
  const index: number[] = [];
  for (let k = 0; k < CARDS; k++) {
    const i = k % SHOWN.length;
    const [column, row] = [i % COLUMNS, Math.floor(i / COLUMNS)];
    for (let j = 0; j <= BENDS; j++) {
      // It moves to the left, and is read from there.
      // Not quite to the edge, or the next one on the sheet shows through at a distance.
      const u = (column + 1 - EDGE - (j / BENDS) * (1 - 2 * EDGE)) / COLUMNS;
      uv.push(u, 1 - (row + 1 - EDGE) / ROWS, u, 1 - (row + EDGE) / ROWS);
      const n = (k * (BENDS + 1) + j) * 2;
      if (j < BENDS) index.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
  }
  GEOMETRY.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  GEOMETRY.setIndex(index);
  GEOMETRY.boundingSphere = new Sphere(new Vector3(), 100);
}

/** What is far away goes the colour of the backdrop. */
export const air = { value: new Color() };
const MATERIAL = new ShaderMaterial({
  side: DoubleSide,
  uniforms: { map: { value: printed() }, air },
  vertexShader: 'varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * at; }',
  fragmentShader: /* glsl */ `
    uniform sampler2D map;
    uniform vec3 air;
    varying vec2 vUv;
    varying vec3 vAt;
    void main() {
      vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
      vec3 c = texture2D(map, vUv).rgb * (0.80 + 0.20 * smoothstep(0.55, 1.0, abs(n.z)));
      gl_FragColor = vec4(mix(c, air, 0.75 * smoothstep(27.0, 44.0, -vAt.z)), 1.0);
      #include <colorspace_fragment>
    }
  `,
});
export const ribbon = new Mesh(GEOMETRY, MATERIAL);
ribbon.frustumCulled = false;
ribbon.renderOrder = -998;

/** One of the two ends of a bend: where it is, and which way is up there. */
function place(at: number, s: number, lift: number): void {
  const t = Math.min(Math.max((s / LONG) * STEPS, 0), STEPS);
  const i = Math.min(Math.floor(t), STEPS - 1);
  const f = t - i;
  const x = TABLE[i * 3] + (TABLE[i * 3 + 3] - TABLE[i * 3]) * f;
  const y = TABLE[i * 3 + 1] + (TABLE[i * 3 + 4] - TABLE[i * 3 + 1]) * f + 0.24 * Math.sin(s * 0.42 - clock * 1.1) + lift;
  const z = TABLE[i * 3 + 2] + (TABLE[i * 3 + 5] - TABLE[i * 3 + 2]) * f;
  // It twists a little as it goes, like anything that is towed.
  const lean = 0.26 * Math.sin(s * 0.33 - clock * 0.8);
  const h = CARD.h / 2;
  corners.setXYZ(at, x - lean * 0.35 * h, y - h, z - lean * h);
  corners.setXYZ(at + 1, x + lean * 0.35 * h, y + h, z + lean * h);
}

export function stepRibbon(dt: number): void {
  const still = reducedMotion();
  clock += still ? 0 : dt;
  speed = damp(speed, over.card >= 0 ? CRUISE * 0.15 : CRUISE, 2.2, dt);
  if (!still) travel = (travel + speed * dt) % ROUND;
  if (on) behind = still ? 0 : damp(behind, 0, 2.1, dt);
  else past = still ? LONG : Math.min(past + (6 + past * 3.2) * dt, LONG);
  ribbon.visible = past < LONG;
  if (!ribbon.visible) return;
  for (let k = 0; k < CARDS; k++) {
    let s = ((k * PITCH + travel) % ROUND) - PITCH;
    s += past - behind;
    // Off either end they lie folded up on it, out of the window.
    const lift = k === over.card ? 0.22 : 0;
    for (let j = 0; j <= BENDS; j++) place((k * (BENDS + 1) + j) * 2, s + (j / BENDS) * CARD.w, lift);
  }
  corners.needsUpdate = true;
}

const _ray = new Raycaster();
const _at = new Vector2();
/** @param x, y -1 to 1, across the window and up it. @returns where the card that is there leads, or null. */
export function cardAt(x: number, y: number, camera: Camera): string | null {
  over.card = -1;
  if (!ribbon.visible) return null;
  _ray.setFromCamera(_at.set(x, y), camera);
  const [hit] = _ray.intersectObject(ribbon);
  over.card = hit?.faceIndex == null ? -1 : Math.floor(hit.faceIndex / (BENDS * 2));
  if (over.card < 0) return null;
  return '/portfolio#skills';
}
