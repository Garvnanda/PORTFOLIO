/**
 * Turns the EC135 source in `assets-src/ec135/x` (CC-BY-4.0, see content/credits.ts) into
 * `public/models/aircraft.glb`. Run by hand when the source or this file changes:
 *
 *   node scripts/build-aircraft.mjs && python scripts/build-livery.py
 *
 * What it does that a converter does not:
 *  - drops the crew and the stretcher, and puts the rest in our metres: skids at y = 0,
 *    mast over x = z = 0, nose toward -Z
 *  - finds every knob, key and lever in the cockpit mesh and numbers it (`_PART`), so the
 *    site can move, light and click each one while they stay one draw call
 *  - works out how much sky each vertex can see and stores it as vertex colour. That is the
 *    soft shadow under, behind and between parts, paid for here and free at run time.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Ray, Vector3, DoubleSide } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const SRC = 'assets-src/ec135/x/';
const OUT = 'public/models/aircraft.glb';
const LENGTH = 12.2; // m, nose to tail

const gltf = JSON.parse(readFileSync(SRC + 'scene.gltf', 'utf8'));
const bin = readFileSync(SRC + 'scene.bin');
const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);

const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const READ = { 5126: ['getFloat32', 4], 5125: ['getUint32', 4], 5123: ['getUint16', 2], 5121: ['getUint8', 1] };
function accessor(i) {
  const a = gltf.accessors[i];
  const v = gltf.bufferViews[a.bufferView];
  const n = WIDTH[a.type];
  const [read, bytes] = READ[a.componentType];
  const stride = v.byteStride || n * bytes;
  const start = (v.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Float64Array(a.count * n);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = view[read](start + k * stride + c * bytes, true);
  return out;
}

// World matrices, and the parent of every node.
const world = [];
(function walk(ids, parent) {
  for (const id of ids) {
    const n = gltf.nodes[id];
    const local = n.matrix
      ? new Matrix4().fromArray(n.matrix)
      : new Matrix4().compose(
          new Vector3(...(n.translation ?? [0, 0, 0])),
          new Quaternion(...(n.rotation ?? [0, 0, 0, 1])),
          new Vector3(...(n.scale ?? [1, 1, 1])),
        );
    world[id] = parent.clone().multiply(local);
    walk(n.children ?? [], world[id]);
  }
})(gltf.scenes[gltf.scene ?? 0].nodes, new Matrix4());

/** Name in the output, by source material. Anything not listed is left behind. */
const GROUP = {
  EC135_Body_Outer_Mat: 'outer',
  EC135_Body_Back_Mat: 'back',
  EC135_Body_Inner_Mat: 'inner',
  EC135_PilotSeat_Mat: 'seats',
  EC135_CockpitButtons_Mat: 'controls',
  EC135_Glass_Mat: 'glass',
};
/** Triangles to keep of each, as a fraction. The seats are 28k of cushion nobody faces. */
const KEEP = { outer: 0.72, back: 0.5, inner: 0.9, seats: 0.24, controls: 0.75, glass: 1, rotor: 1, fan: 1 };

const groups = {};
gltf.nodes.forEach((node, id) => {
  if (node.mesh === undefined) return;
  for (const p of gltf.meshes[node.mesh].primitives) {
    const material = gltf.materials[p.material].name;
    const index = Array.from(accessor(p.indices));
    const name = material === 'EC135_Rotor_Mat' ? (index.length > 1000 ? 'rotor' : 'fan') : GROUP[material];
    if (!name) continue;
    const position = accessor(p.attributes.POSITION);
    const normal = accessor(p.attributes.NORMAL);
    const uv = accessor(p.attributes.TEXCOORD_0);
    const count = position.length / 3;
    const skin = node.skin === undefined ? null : gltf.skins[node.skin];
    let bones, joints, weights;
    if (skin) {
      const inverse = accessor(skin.inverseBindMatrices);
      bones = skin.joints.map((j, k) => world[j].clone().multiply(new Matrix4().fromArray(inverse, k * 16)));
      joints = accessor(p.attributes.JOINTS_0);
      weights = accessor(p.attributes.WEIGHTS_0);
    }
    const g = (groups[name] ??= { position: [], normal: [], uv: [], index: [] });
    const first = g.position.length / 3;
    const v = new Vector3();
    const sum = new Vector3();
    for (let i = 0; i < count; i++) {
      for (const [from, to, isPoint] of [[position, g.position, true], [normal, g.normal, false]]) {
        sum.set(0, 0, 0);
        const parts = skin ? 4 : 1;
        for (let k = 0; k < parts; k++) {
          const w = skin ? weights[i * 4 + k] : 1;
          if (!w) continue;
          const m = skin ? bones[joints[i * 4 + k]] : world[id];
          v.fromArray(from, i * 3);
          if (isPoint) v.applyMatrix4(m);
          else v.transformDirection(m);
          sum.addScaledVector(v, w);
        }
        if (!isPoint) sum.normalize();
        to.push(sum.x, sum.y, sum.z);
      }
      g.uv.push(uv[i * 2], uv[i * 2 + 1]);
    }
    for (const i of index) g.index.push(first + i);
  }
});

// Into metres.
const span = (names, axis) => {
  let [min, max] = [Infinity, -Infinity];
  for (const n of names) for (let i = axis; i < groups[n].position.length; i += 3) {
    min = Math.min(min, groups[n].position[i]);
    max = Math.max(max, groups[n].position[i]);
  }
  return [min, max];
};
const body = ['outer', 'back'];
const [front, rear] = span(body, 2);
const scale = LENGTH / (rear - front);
const [left, right] = span(['outer'], 0);
const [rotorFront, rotorRear] = span(['rotor'], 2);
const origin = [(left + right) / 2, span(body, 1)[0], (rotorFront + rotorRear) / 2];
for (const g of Object.values(groups)) for (let i = 0; i < g.position.length; i++) g.position[i] = (g.position[i] - origin[i % 3]) * scale;

/** Pieces of a mesh that touch nothing else in it. */
function components(g) {
  const count = g.position.length / 3;
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i) => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]];
    return i;
  };
  const seen = new Map();
  for (let i = 0; i < count; i++) {
    const key = [0, 1, 2].map((c) => Math.round(g.position[i * 3 + c] * 1e5)).join();
    if (seen.has(key)) parent[find(i)] = find(seen.get(key));
    else seen.set(key, i);
  }
  for (let t = 0; t < g.index.length; t += 3) {
    parent[find(g.index[t + 1])] = find(g.index[t]);
    parent[find(g.index[t + 2])] = find(g.index[t]);
  }
  const id = new Map();
  return Array.from({ length: count }, (_, i) => {
    const root = find(i);
    if (!id.has(root)) id.set(root, id.size);
    return id.get(root);
  });
}

// Before anything is thinned out, or the pieces would not be whole.
groups.controls.part = components(groups.controls);
const parts = [];
groups.controls.part.forEach((id, i) => {
  const p = (parts[id] ??= { min: [9, 9, 9], max: [-9, -9, -9], u: [9, 9, -9, -9], n: 0 });
  for (let c = 0; c < 3; c++) {
    p.min[c] = Math.min(p.min[c], groups.controls.position[i * 3 + c]);
    p.max[c] = Math.max(p.max[c], groups.controls.position[i * 3 + c]);
  }
  for (let c = 0; c < 2; c++) {
    p.u[c] = Math.min(p.u[c], groups.controls.uv[i * 2 + c]);
    p.u[c + 2] = Math.max(p.u[c + 2], groups.controls.uv[i * 2 + c]);
  }
  p.n++;
});

await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true; // what the version three ships calls the UV-aware one
for (const [name, g] of Object.entries(groups)) {
  const target = Math.floor((g.index.length / 3) * KEEP[name]) * 3;
  if (target >= g.index.length) continue;
  const count = g.position.length / 3;
  const extra = new Float32Array(count * 5);
  for (let i = 0; i < count; i++) {
    extra.set(g.normal.slice(i * 3, i * 3 + 3), i * 5);
    extra.set(g.uv.slice(i * 2, i * 2 + 2), i * 5 + 3);
  }
  const [index, error] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(g.index), new Float32Array(g.position), 3, extra, 5, [0.6, 0.6, 0.6, 1.5, 1.5], null, target, 0.02, [],
  );
  console.log(`${name}: ${g.index.length / 3} -> ${index.length / 3} triangles, error ${error.toFixed(4)}`);
  // Keep only the vertices still in use.
  const map = new Map();
  const next = { position: [], normal: [], uv: [], index: [], part: g.part && [] };
  for (const i of index) {
    if (!map.has(i)) {
      map.set(i, map.size);
      next.position.push(...g.position.slice(i * 3, i * 3 + 3));
      next.normal.push(...g.normal.slice(i * 3, i * 3 + 3));
      next.uv.push(...g.uv.slice(i * 2, i * 2 + 2));
      next.part?.push(g.part[i]);
    }
    next.index.push(map.get(i));
  }
  groups[name] = next;
}

// How much sky each vertex sees. The rotor turns and the glass lets light through: neither blocks.
{
  const position = [];
  const index = [];
  for (const name of ['outer', 'back', 'inner', 'seats', 'controls']) {
    const first = position.length / 3;
    for (const v of groups[name].position) position.push(v);
    for (const i of groups[name].index) index.push(first + i);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  const bvh = new MeshBVH(g);
  const RAYS = 48;
  const ray = new Ray();
  const n = new Vector3();
  const t = new Vector3();
  const b = new Vector3();
  for (const [name, group] of Object.entries(groups)) {
    // Outside, a metre away is near; inside, the far wall is not a shadow.
    const reach = name === 'outer' || name === 'back' ? 1.6 : name === 'controls' ? 0.12 : 0.7;
    const wide = name === 'controls' ? 0.0006 : 0.004;
    group.ao = new Float32Array(group.position.length / 3);
    if (name === 'glass') { group.ao.fill(1); continue; }
    for (let i = 0; i < group.ao.length; i++) {
      n.fromArray(group.normal, i * 3);
      t.set(Math.abs(n.x) < 0.8 ? 1 : 0, Math.abs(n.x) < 0.8 ? 0 : 1, 0).cross(n).normalize();
      b.crossVectors(n, t);
      let open = 0;
      for (let k = 0; k < RAYS; k++) {
        const u = (k + 0.5) / RAYS;
        const a = k * 2.399963;
        const r = Math.sqrt(u);
        const z = Math.sqrt(1 - u);
        ray.origin.fromArray(group.position, i * 3).addScaledVector(n, wide);
        ray.direction.set(0, 0, 0).addScaledVector(t, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r).addScaledVector(n, z).normalize();
        const hit = bvh.raycastFirst(ray, DoubleSide, 0, reach);
        open += hit ? Math.min(hit.distance / reach, 1) ** 1.2 * 0.75 : 1;
      }
      group.ao[i] = open / RAYS;
    }
  }
}

// ── GLB, with the integer attributes three reads without a decoder. ──
const json = {
  asset: { version: '2.0', generator: 'scripts/build-aircraft.mjs', copyright: 'EC 135 by GRIP420, CC-BY-4.0, modified' },
  extensionsUsed: ['KHR_mesh_quantization'],
  extensionsRequired: ['KHR_mesh_quantization'],
  scene: 0,
  scenes: [{ nodes: [] }],
  nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [{}],
};
const chunks = [];
let offset = 0;
function put(array, components, type, target, extra = {}) {
  const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const pad = Buffer.alloc((4 - (bytes.length % 4)) % 4);
  json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target, ...(extra.stride ? { byteStride: extra.stride } : {}) });
  chunks.push(bytes, pad);
  offset += bytes.length + pad.length;
  const componentType = { Int8Array: 5120, Uint8Array: 5121, Int16Array: 5122, Uint16Array: 5123, Uint32Array: 5125, Float32Array: 5126 }[array.constructor.name];
  const { stride: _s, count, ...rest } = extra;
  json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: count ?? array.length / components, type, ...rest });
  return json.accessors.length - 1;
}
let total = 0;
for (const [name, g] of Object.entries(groups)) {
  const count = g.position.length / 3;
  total += g.index.length / 3;
  const lo = [0, 1, 2].map((c) => g.position.reduce((m, v, i) => (i % 3 === c ? Math.min(m, v) : m), Infinity));
  const hi = [0, 1, 2].map((c) => g.position.reduce((m, v, i) => (i % 3 === c ? Math.max(m, v) : m), -Infinity));
  const centre = lo.map((v, c) => (v + hi[c]) / 2);
  const half = Math.max(...lo.map((v, c) => (hi[c] - v) / 2));
  const position = new Int16Array(count * 4);
  const normal = new Int8Array(count * 4);
  const uv = new Float32Array(g.uv);
  const color = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) {
      position[i * 4 + c] = Math.round(((g.position[i * 3 + c] - centre[c]) / half) * 32767);
      normal[i * 4 + c] = Math.round(g.normal[i * 3 + c] * 127);
      color[i * 4 + c] = Math.round(g.ao[i] * 255);
    }
    color[i * 4 + 3] = 255;
  }
  const attributes = {
    POSITION: put(position, 3, 'VEC3', 34962, { stride: 8, count, normalized: true, min: [-1, -1, -1], max: [1, 1, 1] }),
    NORMAL: put(normal, 3, 'VEC3', 34962, { stride: 4, count, normalized: true }),
    TEXCOORD_0: put(uv, 2, 'VEC2', 34962),
    COLOR_0: put(color, 4, 'VEC4', 34962, { normalized: true }),
  };
  if (g.part) attributes._PART = put(new Float32Array(g.part), 1, 'SCALAR', 34962);
  const indices = put(count > 65535 ? new Uint32Array(g.index) : new Uint16Array(g.index), 1, 'SCALAR', 34963);
  json.meshes.push({ name, primitives: [{ attributes, indices }] });
  json.nodes.push({ name, mesh: json.meshes.length - 1, translation: centre, scale: [half, half, half] });
  json.scenes[0].nodes.push(json.nodes.length - 1);
}
json.buffers[0].byteLength = offset;
let text = JSON.stringify(json);
text += ' '.repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
const head = Buffer.alloc(20);
head.write('glTF', 0);
head.writeUInt32LE(2, 4);
head.writeUInt32LE(28 + Buffer.byteLength(text) + offset, 8);
head.writeUInt32LE(Buffer.byteLength(text), 12);
head.write('JSON', 16);
const mid = Buffer.alloc(8);
mid.writeUInt32LE(offset, 0);
mid.write('BIN\0', 4);
mkdirSync('public/models', { recursive: true });
writeFileSync(OUT, Buffer.concat([head, Buffer.from(text), mid, ...chunks]));

const round = (v) => +v.toFixed(4);
const summary = {
  parts: parts.map((p, id) => ({ id, min: p.min.map(round), max: p.max.map(round), u: p.u.map(round), n: p.n })),
  boxes: Object.fromEntries(Object.keys(groups).map((n) => [n, [0, 1, 2].map((a) => span([n], a).map(round))])),
};
mkdirSync('node_modules/.tmp', { recursive: true });
writeFileSync('node_modules/.tmp/aircraft.json', JSON.stringify(summary));
console.log(`${OUT}: ${total} triangles, ${((28 + text.length + offset) / 1e6).toFixed(2)}MB, ${parts.length} cockpit pieces`);
console.log(JSON.stringify(summary.boxes));
