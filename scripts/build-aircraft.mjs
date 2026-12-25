/**
 * Turns the EC135 source in `assets-src/ec135/x` (CC-BY-4.0, see content/credits.ts) into
 * `public/models/aircraft.glb`. Run by hand when the source or this file changes:
 *
 *   node scripts/build-aircraft.mjs && python scripts/build-livery.py
 *
 * What it does that a converter does not:
 *  - drops the stretcher and one of the two crew, whose seat is the visitor's, and puts the rest
 *    in our metres: skids at y = 0, mast over x = z = 0, nose toward -Z
 *  - makes one piece of the pilot who stays, out of the clothes, the helmet and what shows of
 *    the person in them
 *  - finds every knob, key and lever in the cockpit mesh and numbers it (`_PART`), so the
 *    site can move, light and click each one while they stay one draw call
 *  - lays the front panel out again round three large screens. As it was modelled it had nine
 *    small ones, and from the seat nobody could read a word on them
 *  - takes the sticks, collectives and pedals off the seats they were modelled with, so they
 *    can move
 *  - works out how much sky each vertex can see and stores it as vertex colour. That is the
 *    soft shadow under, behind and between parts, paid for here and free at run time.
 *
 * `meshoptimizer` comes with @types/three, and is not in package.json.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { MeshoptSimplifier } from 'meshoptimizer';
import { Matrix4, Quaternion, Ray, Vector3 } from 'three';
import { Rays } from './rays.mjs';

const SRC = 'assets-src/ec135/x/';
const OUT = 'public/models/aircraft.glb';
const LENGTH = 12.2; // m, nose to tail

// The plane of the front panel: X to the right, `UP` along it, `OUT` of it, from its middle.
const OUT_OF = new Vector3(0, Math.sin((14 * Math.PI) / 180), Math.cos((14 * Math.PI) / 180));
const UP = new Vector3(0, OUT_OF.z, -OUT_OF.y);
const MIDDLE = new Vector3(0, 1.92, -2.852);
const onPanel = (x, u, out) => MIDDLE.clone().addScaledVector(UP, u).addScaledVector(OUT_OF, out).setX(x);

/** What is there to read, on glass: middle and size, m. The numbers are those of the frames they had, and `content/cockpit.ts` knows them by those. */
const GLASS = 0.0035; // m it lies behind the lip of its hole
const SCREENS = [
  { id: 301, x: -0.234, u: 0.0145, w: 0.2, h: 0.1417 },
  { id: 298, x: 0, u: 0.0145, w: 0.2, h: 0.1417 },
  { id: 299, x: 0.234, u: 0.0145, w: 0.2, h: 0.1417 },
  { id: 297, x: 0, u: 0.1205, w: 0.668, h: 0.036 },
];
const GAUGES = [-2, -1, 0, 1, 2].map((i) => ({ x: i * 0.0695, u: -0.1165, w: 0.0662, h: 0.0662 }));
/** Two plates of metal: the frame of all four, and what the gauges and the knobs are set in. x, u, m. */
const PLATES = [
  { x0: -0.348, x1: 0.348, u0: -0.07, u1: 0.1455, face: 0.004, holes: SCREENS },
  { x0: -0.348, x1: 0.348, u0: -0.16, u1: -0.0735, face: 0, holes: GAUGES },
];
/** How much further out a key stands than it was modelled. */
const TALLER = 2.4;
const LONGEST = 0.0135; // m, of a knob
const WALL = -0.0098; // m, just off what the panel is screwed to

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
/** The pilot, by source material: where on the one texture `build-livery.py` makes of theirs each goes (x, y, size), and triangles to keep. */
const CREW = {
  ResucePilot_Top_Mat: { at: [0, 0, 0.5], keep: 2100 },
  ResucePilot_Bottoms_Mat: { at: [0.5, 0, 0.5], keep: 1100 },
  Body6: { at: [0, 0.5, 0.5], keep: 1900 },
  ResucePilot_Helmet_Mat: { at: [0.5, 0.5, 0.25], keep: 1000 },
  Shoes6: { at: [0.75, 0.5, 0.25], keep: 420 },
};
/** Triangles to keep of each, as a fraction. The seats are 28k of cushion nobody faces. */
const KEEP = { outer: 0.72, back: 0.5, inner: 0.9, seats: 0.24, levers: 0.3, controls: 0.75, glass: 1, rotor: 1, fan: 1 };

const groups = {};
/** Which seat somebody is in: -1 on the left, 1 on the right. */
function crewSide(id) {
  const p = accessor(gltf.meshes[gltf.nodes[id].mesh].primitives[0].attributes.POSITION);
  let sum = 0;
  for (let i = 0; i < p.length; i += 3) sum += new Vector3().fromArray(p, i).applyMatrix4(world[id]).x;
  return Math.sign(sum);
}
gltf.nodes.forEach((node, id) => {
  if (node.mesh === undefined) return;
  for (const p of gltf.meshes[node.mesh].primitives) {
    const material = gltf.materials[p.material].name;
    const index = Array.from(accessor(p.indices));
    const name = material === 'EC135_Rotor_Mat' ? (index.length > 1000 ? 'rotor' : 'fan') : CREW[material] ? material : GROUP[material];
    // Both are the same person, and the one on the left is not needed.
    if (!name || /^Eyelashes/.test(node.name) || (CREW[material] && crewSide(id) < 0)) continue;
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
const cockpit = describeCockpit(groups.controls);
groups.controls.part = cockpit.part;
const levers = splitLevers();

/** What is under the clothes is a whole person, and nobody will ever see that. */
function dropHidden() {
  const position = [];
  const index = [];
  for (const name of Object.keys(CREW)) {
    const first = position.length / 3;
    for (const v of groups[name].position) position.push(v);
    for (const i of groups[name].index) index.push(first + i);
  }
  const rays = new Rays(position, index);
  const ray = new Ray();
  const n = new Vector3();
  for (const name of ['Body6', 'Shoes6']) {
    const g = groups[name];
    const seen = Array.from({ length: g.position.length / 3 }, (_, i) => {
      n.fromArray(g.normal, i * 3);
      let open = 0;
      for (let k = 0; k < 40; k++) {
        const z = 1 - (2 * (k + 0.5)) / 40;
        const a = k * 2.399963;
        ray.direction.set(Math.cos(a) * Math.sqrt(1 - z * z), Math.sin(a) * Math.sqrt(1 - z * z), z);
        if (ray.direction.dot(n) < 0.05) continue;
        ray.origin.fromArray(g.position, i * 3).addScaledVector(n, 0.002);
        if (rays.first(ray.origin, ray.direction, 0.6) === Infinity) open++;
      }
      return open > 1;
    });
    const kept = [];
    for (let t = 0; t < g.index.length; t += 3) if (seen[g.index[t]] || seen[g.index[t + 1]] || seen[g.index[t + 2]]) kept.push(g.index[t], g.index[t + 1], g.index[t + 2]);
    console.log(`${name}: ${kept.length / 3} of ${g.index.length / 3} triangles show`);
    g.index = kept;
  }
}

/** Five pieces with five textures, into one with one. */
function mergeCrew() {
  const pilot = { position: [], normal: [], uv: [], index: [] };
  for (const [name, { at: [x, y, size] }] of Object.entries(CREW)) {
    const g = groups[name];
    const first = pilot.position.length / 3;
    for (const v of g.position) pilot.position.push(v);
    for (const v of g.normal) pilot.normal.push(v);
    // Some of it lies over the edge of its own texture, and would be on somebody else's here.
    g.uv.forEach((v, i) => pilot.uv.push((i % 2 ? y : x) + (v < 0 || v > 1 ? v - Math.floor(v) : v) * size));
    for (const i of g.index) pilot.index.push(first + i);
    delete groups[name];
  }
  groups.pilot = pilot;
}

/**
 * The sticks, collectives and pedals of both crew, out of the seats' mesh and into their own.
 * `_PART` says which lever each vertex belongs to, from 1, in the order returned.
 */
function splitLevers() {
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  // Piece numbers in the seats' mesh. The pilot is on the left.
  const list = [
    { kind: 'cyclic', ids: [...range(46, 49), ...range(52, 55)], shaft: 55, end: 1 },
    { kind: 'cyclic', ids: [...range(14, 17), ...range(20, 23)], shaft: 23, end: 1 },
    { kind: 'collective', ids: [...range(32, 42), ...range(59, 63)], shaft: 60, end: 2 },
    { kind: 'collective', ids: [...range(0, 10), ...range(27, 31)], shaft: 28, end: 2 },
    { kind: 'pedals', ids: [43, 50], shaft: 50, end: 1 }, { kind: 'pedals', ids: [44, 51], shaft: 51, end: 1 },
    { kind: 'pedals', ids: [11, 18], shaft: 18, end: 1 }, { kind: 'pedals', ids: [12, 19], shaft: 19, end: 1 },
  ];
  const g = groups.seats;
  const piece = components(g);
  const lever = new Map(list.flatMap(({ ids }, n) => ids.map((id) => [id, n + 1])));
  const take = (wanted) => {
    const map = new Map();
    const out = { position: [], normal: [], uv: [], index: [], part: [] };
    for (const i of g.index) {
      const part = lever.get(piece[i]) ?? 0;
      if (part > 0 !== wanted) continue;
      if (!map.has(i)) {
        map.set(i, map.size);
        out.position.push(...g.position.slice(i * 3, i * 3 + 3));
        out.normal.push(...g.normal.slice(i * 3, i * 3 + 3));
        out.uv.push(...g.uv.slice(i * 2, i * 2 + 2));
        out.part.push(part);
      }
      out.index.push(map.get(i));
    }
    return out;
  };
  const found = list.map(({ kind, ids, shaft, end }) => {
    const [min, max] = [[9, 9, 9], [-9, -9, -9]];
    const foot = [];
    piece.forEach((id, i) => {
      if (!ids.includes(id)) return;
      const p = g.position.slice(i * 3, i * 3 + 3);
      p.forEach((v, c) => { min[c] = Math.min(min[c], v); max[c] = Math.max(max[c], v); });
      if (id === shaft) foot.push(p);
    });
    // It turns about its foot: the bottom of a stick, the back of a collective.
    const last = end === 1 ? Math.min(...foot.map((p) => p[1])) + 0.03 : -Math.max(...foot.map((p) => p[2])) + 0.03;
    const near = foot.filter((p) => (end === 1 ? p[1] : -p[2]) < last);
    const pivot = [0, 1, 2].map((c) => near.reduce((sum, p) => sum + p[c], 0) / near.length);
    return { kind, ...Object.fromEntries(Object.entries({ pivot, min, max }).map(([k, v]) => [k, v.map((x) => +x.toFixed(4))])) };
  });
  groups.levers = take(true);
  const rest = take(false);
  delete rest.part;
  groups.seats = rest;
  return found;
}

/**
 * Puts the pieces of the panel where they are to be. The first number of each is the one that
 * goes there; the others are what sits on it, and go along. Pieces that are not wanted any more
 * are returned.
 */
function layOut(g, piece) {
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const members = [];
  piece.forEach((id, i) => (members[id] ??= []).push(i));
  const p = new Vector3();
  const read = (i) => {
    p.fromArray(g.position, i * 3).sub(MIDDLE);
    return [p.x, p.dot(UP), p.dot(OUT_OF)];
  };
  const box = (id) => {
    const [min, max] = [[9, 9, 9], [-9, -9, -9]];
    for (const i of members[id]) read(i).forEach((v, c) => { min[c] = Math.min(min[c], v); max[c] = Math.max(max[c], v); });
    return { mid: min.map((v, c) => (v + max[c]) / 2), size: max.map((v, c) => v - min[c]), foot: min[2] };
  };
  /** @param foot where its underside is to be, out of the panel. @param size how much larger, or [w, h] in m. */
  const put = (ids, x, u, foot, size = 1) => {
    const b = box(ids[0]);
    const [kx, ku] = Array.isArray(size) ? [size[0] / b.size[0], size[1] / b.size[1]] : [size, size];
    for (const id of ids) for (const i of members[id]) {
      const [px, pu, po] = read(i);
      onPanel(x + (px - b.mid[0]) * kx, u + (pu - b.mid[1]) * ku, foot + po - b.foot).toArray(g.position, i * 3);
    }
  };

  const LOWER = PLATES[1].face;
  range(136, 140).forEach((id, i) => put([id, 125 + i * 2, 126 + i * 2], GAUGES[i].x, GAUGES[i].u, LOWER + 0.003 - box(id).size[2], 1.15));
  for (const [ids, x] of [[[143, 144], -0.2095], [[141, 142], 0.2095]]) put(ids, x, -0.1165, -0.012);
  for (const [ids, x, u] of [[[91, 292], -0.319, -0.104], [[92, 293], -0.319, -0.1425], [[90, 291], 0.267, -0.104], [[89, 290], 0.267, -0.1425]]) put(ids, x, u, LOWER);
  for (const [id, x, u] of [[95, -0.267, -0.104], [96, -0.267, -0.1425], [93, 0.319, -0.104], [94, 0.319, -0.1425]]) put([id], x, u, LOWER, 1.25);
  // Three that stood on a plate of their own join the row on the shelf below.
  for (const [ids, x] of [[[73, 74], -0.122], [[72, 71], -0.1], [[75, 76], -0.078]]) put(ids, x, box(77).mid[1], box(77).foot);

  // Two columns of keys, between the screens.
  const FACE = PLATES[0].face;
  const KEY = [0.021, 0.0122]; // m
  const column = (ids, x, from) => ids.forEach((id, i) => put([id], x, from - i * 0.0154, FACE, KEY));
  column([307, 308, 309, 310, 311], -0.117, 0.0785);
  column([303, 304, 305, 306], -0.117, -0.0052);
  column([312, 313, 315, 314, 316], 0.117, 0.0785);
  put([295], 0.117, -0.0105, FACE, [0.021, 0.02]);
  put([296], 0.117, -0.0375, FACE, [0.021, 0.02]);

  // As many of the screws as there are corners.
  const corners = [
    ...[-0.3425, 0.3425].flatMap((x) => [0.1405, -0.0645].map((u) => [x, u, FACE])),
    ...[-0.117, 0.117].map((x) => [x, 0.0935, FACE]),
    ...[-0.3425, 0.3425].flatMap((x) => [-0.079, -0.1545].map((u) => [x, u, LOWER])),
  ];
  corners.forEach(([x, u, face], i) => put([97 + i], x, u, face - 0.0006, 0.85));
  return new Set([135, 294, 297, 298, 299, 300, 301, 302, ...range(97 + corners.length, 124)]);
}

/** The two plates, made here: flat metal with holes in it, and a lip round every hole. */
function plates(g, part) {
  const LIP = 0.0016; // m
  const FINE = 0.03; // m, or there would be nowhere to put the soft shadows
  const add = (corners, n) => {
    const first = g.position.length / 3;
    for (const q of corners) {
      g.position.push(q.x, q.y, q.z);
      g.normal.push(n.x, n.y, n.z);
      g.uv.push(0, 0);
      g.part.push(part);
    }
    g.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const cut = (values) => {
    const sorted = [...new Set(values.map((v) => +v.toFixed(5)))].sort((a, b) => a - b);
    return sorted.flatMap((v, i) => {
      if (i === sorted.length - 1) return [v];
      const steps = Math.ceil((sorted[i + 1] - v) / FINE);
      return Array.from({ length: steps }, (_, k) => v + ((sorted[i + 1] - v) * k) / steps);
    });
  };
  /** Round a rectangle, from one height to another: the four sides of a hole, or of the plate itself. */
  const around = ([x0, x1, u0, u1], from, [a0, a1, b0, b1], to) => {
    const ring = [[x0, u0, a0, b0], [x1, u0, a1, b0], [x1, u1, a1, b1], [x0, u1, a0, b1]];
    ring.forEach(([x, u, a, b], i) => {
      const [x2, u2, a2, b2] = ring[(i + 1) % 4];
      const quad = [onPanel(x, u, from), onPanel(x2, u2, from), onPanel(a2, b2, to), onPanel(a, b, to)];
      add(quad, quad[1].clone().sub(quad[0]).cross(quad[3].clone().sub(quad[0])).normalize());
    });
  };
  const grown = ([x0, x1, u0, u1], by) => [x0 - by, x1 + by, u0 - by, u1 + by];
  for (const { x0, x1, u0, u1, face, holes } of PLATES) {
    const open = holes.map(({ x, u, w, h }) => [x - w / 2, x + w / 2, u - h / 2, u + h / 2]);
    const wide = open.map((o) => grown(o, LIP));
    const outer = [x0, x1, u0, u1];
    const [xs, us] = [cut([x0, x1, ...wide.flatMap((o) => [o[0], o[1]])]), cut([u0, u1, ...wide.flatMap((o) => [o[2], o[3]])])];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < us.length - 1; j++) {
      const [x, u] = [(xs[i] + xs[i + 1]) / 2, (us[j] + us[j + 1]) / 2];
      if (wide.some((o) => x > o[0] && x < o[1] && u > o[2] && u < o[3])) continue;
      add([onPanel(xs[i], us[j], face), onPanel(xs[i + 1], us[j], face), onPanel(xs[i + 1], us[j + 1], face), onPanel(xs[i], us[j + 1], face)], OUT_OF);
    }
    around(grown(outer, LIP), face - LIP, outer, face);
    around(grown(outer, LIP), WALL, grown(outer, LIP), face - LIP);
    open.forEach((o, i) => {
      around(wide[i], face, o, face - LIP);
      around(o, face - LIP, o, face - LIP - GLASS);
    });
  }
}

/**
 * Every piece of the cockpit mesh, sorted into controls. The numbers are piece numbers in
 * this one source file, read off a labelled render of it.
 */
function describeCockpit(g) {
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const kinds = {
    knob: [...range(0, 50), 69, ...range(87, 96)],
    key: [...range(51, 62), ...range(184, 189), ...range(194, 205), ...range(210, 282), 286, 287, 295, 296, ...range(303, 316)],
    toggle: [68, 71, 74, 76, 78, 80, 82, 84, 86],
    rotary: [63, 65],
    vent: [142, 144],
  };
  /** Moves with the control it sits on: white pointers, and the rotaries' dials. */
  const riders = [...range(145, 183), ...range(190, 193), ...range(206, 209), 283, 284, 285, ...range(288, 293)];
  const screens = [317, 136, 137, 138, 139, 140];

  const piece = components(g);
  const gone = layOut(g, piece);
  g.index = g.index.filter((_, k) => !gone.has(piece[g.index[k - (k % 3)]]));
  const pieces = [];
  const at = (i) => new Vector3().fromArray(g.position, i * 3);
  piece.forEach((id, i) => {
    const p = (pieces[id] ??= { min: new Vector3(9, 9, 9), max: new Vector3(-9, -9, -9), axis: new Vector3(), faces: [] });
    p.min.min(at(i));
    p.max.max(at(i));
  });
  for (let t = 0; t < g.index.length; t += 3) {
    const [a, b, c] = [at(g.index[t]), at(g.index[t + 1]), at(g.index[t + 2])];
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const p = pieces[piece[g.index[t]]];
    p.axis.add(n); // The pieces have no back, so what is left over points out of the panel.
    p.faces.push({ n: n.clone().normalize(), area: n.length() / 2, points: [a, b, c] });
  }
  const middle = (p) => p.min.clone().add(p.max).multiplyScalar(0.5);
  const list = (v) => v.toArray().map((x) => +x.toFixed(4));

  const sitsOn = new Map(); // rider -> knob
  for (const id of riders) {
    const c = middle(pieces[id]);
    const far = (k) => middle(pieces[k]).distanceTo(c);
    const owner = [...kinds.knob, ...kinds.rotary].reduce((a, b) => (far(b) < far(a) ? b : a));
    if (far(owner) > 0.03) throw new Error(`piece ${id} sits on nothing`);
    sitsOn.set(id, owner);
  }

  // A key that stands a millimetre out of the panel is a picture of a key: these can be got hold of.
  // And a knob twice as long as it is wide hides its own name, so none is longer than `LONGEST`.
  for (const id of [...kinds.key, ...kinds.knob]) {
    const p = pieces[id];
    const axis = p.axis.clone().normalize();
    const along = p.faces.flatMap((f) => f.points.map((q) => q.dot(axis)));
    const foot = Math.min(...along);
    const k = kinds.key.includes(id) ? TALLER : Math.min(1, LONGEST / (Math.max(...along) - foot));
    const stretch = (q) => q.addScaledVector(axis, (q.dot(axis) - foot) * (k - 1));
    piece.forEach((other, i) => (other === id || sitsOn.get(other) === id) && stretch(at(i)).toArray(g.position, i * 3));
    p.faces.forEach((f) => f.points.forEach(stretch));
    p.min.setScalar(9);
    p.max.setScalar(-9);
    p.faces.forEach((f) => f.points.forEach((q) => [p.min.min(q), p.max.max(q)]));
  }

  const controls = [];
  const control = new Map();
  for (const [kind, ids] of Object.entries(kinds)) {
    for (const id of ids) {
      const p = pieces[id];
      let axis = p.axis.clone().normalize();
      // A lever's collar is square to the panel, and is what the lever turns in.
      const collar = kind === 'toggle' ? pieces[id === 71 ? 72 : id - 1] : p;
      if (kind === 'toggle') axis = collar.axis.clone().normalize();
      control.set(id, controls.length);
      // Square to the panel, which its box in the world is not.
      const up = axis.clone().cross(new Vector3(1, 0, 0)).normalize();
      const reach = (way) => {
        const along = collar.faces.flatMap((f) => f.points.map((q) => q.dot(way)));
        return +(Math.max(...along) - Math.min(...along)).toFixed(4);
      };
      controls.push({ id, kind, axis: list(axis), pivot: list(middle(collar)), min: list(p.min), max: list(p.max), size: [reach(new Vector3(1, 0, 0)), reach(up), reach(axis)] });
    }
  }
  for (const [id, owner] of sitsOn) control.set(id, control.get(owner));
  // The rings the levers stand in are of the metal of the plates.
  for (const id of kinds.toggle) control.set(id === 71 ? 72 : id - 1, controls.length);

  // A screen's glass is the deepest level of its frame that faces the crew.
  const glass = SCREENS.map(({ id, x, u, w, h }) => ({ id, at: list(onPanel(x, u, PLATES[0].face - 0.0016 - GLASS)), normal: list(OUT_OF), w, h }));
  for (const id of screens) {
    const p = pieces[id];
    // Round ones are cut into slivers, the largest of which is on their rim.
    const n = id >= 136 && id <= 140 ? p.axis.clone().normalize() : p.faces.reduce((m, f) => (f.area > m.area ? f : m)).n;
    const level = (f) => f.points[0].dot(n);
    const facing = p.faces.filter((f) => f.n.dot(n) > 0.995 && f.area > 1e-6);
    const deepest = Math.min(...facing.map(level));
    const pane = facing.filter((f) => level(f) < deepest + 0.0008);
    const right = new Vector3(0, 1, 0).cross(n).normalize();
    const up = n.clone().cross(right);
    let [x0, x1, y0, y1] = [9, -9, 9, -9];
    for (const f of pane) for (const q of f.points) {
      x0 = Math.min(x0, q.dot(right)); x1 = Math.max(x1, q.dot(right));
      y0 = Math.min(y0, q.dot(up)); y1 = Math.max(y1, q.dot(up));
    }
    const centre = right.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2)
      .addScaledVector(n, Math.max(...pane.map(level)));
    glass.push({ id, at: list(centre), normal: list(n), w: +(x1 - x0).toFixed(4), h: +(y1 - y0).toFixed(4) });
  }
  return {
    controls,
    screens: glass,
    // 0 is everything that never moves.
    part: piece.map((id) => (control.has(id) ? control.get(id) + 1 : 0)),
  };
}

dropHidden();
await MeshoptSimplifier.ready;
MeshoptSimplifier.useExperimentalFeatures = true; // what the version three ships calls the UV-aware one
for (const [name, g] of Object.entries(groups)) {
  const target = CREW[name] ? CREW[name].keep * 3 : Math.floor((g.index.length / 3) * KEEP[name]) * 3;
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

mergeCrew();
plates(groups.controls, cockpit.controls.length + 1);

// How much sky each vertex sees. The rotor turns and the glass lets light through: neither blocks.
{
  const position = [];
  const index = [];
  for (const name of ['outer', 'back', 'inner', 'seats', 'levers', 'controls', 'pilot']) {
    const first = position.length / 3;
    for (const v of groups[name].position) position.push(v);
    for (const i of groups[name].index) index.push(first + i);
  }
  const rays = new Rays(position, index);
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
        const far = rays.first(ray.origin, ray.direction, reach);
        open += far < Infinity ? (far / reach) ** 1.2 * 0.75 : 1;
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

const [lo, hi] = [0, 1].map((k) => (n, a) => +span([n], a)[k].toFixed(3));
const data = {
  controls: cockpit.controls,
  levers,
  screens: cockpit.screens,
  rotor: { y: +((lo('rotor', 1) + hi('rotor', 1)) / 2).toFixed(3), radius: hi('rotor', 2) },
  fan: { x: +((lo('fan', 0) + hi('fan', 0)) / 2).toFixed(3), y: +((lo('fan', 1) + hi('fan', 1)) / 2).toFixed(3), z: +((lo('fan', 2) + hi('fan', 2)) / 2).toFixed(3) },
};
writeFileSync('src/scene/aircraft.json', JSON.stringify(data));
console.log(`${OUT}: ${total} triangles, ${((28 + text.length + offset) / 1e6).toFixed(2)}MB, ${cockpit.controls.length} controls`);
console.log(data.rotor, data.fan, data.screens);
