import { createRef, useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  Box3, BufferGeometry, CanvasTexture, CustomBlending, Float32BufferAttribute, LinearMipmapLinearFilter, Matrix4, OneMinusSrcAlphaFactor, Ray, ShaderMaterial, SrcAlphaFactor, Vector3, ZeroFactor, type Intersection, type Mesh, type PerspectiveCamera, type Raycaster,
} from 'three';
import { CONTROLS } from '../content/cockpit';
import { SECTIONS } from '../content/portfolio';
import { drag, leanTo, lens, look, lookAhead, lookingDown } from '../sim/look';
import { markOf, operate, readPane, standing, turns, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import { MADE, MATERIALS, PANES, pose, POSE_GLSL, POSE_WIDTH, poseMap, SHAPES } from './aircraft';
import { frameClock } from './frameClock';
import { switches } from './switches';
import { SEAT, VIEWS } from './views';

/**
 * The hands-on half of the cockpit: finding what the pointer is over, working it, and moving
 * it. Every knob, key and lever is part of the panel's own mesh, turned in its own socket by
 * the vertex shader, so nothing here floats and all of it is one draw call.
 */
const TURN = 1.5 * Math.PI; // rad, a knob from one end to the other
const SELECT = 0.7 * Math.PI; // rad, the same for a selector with three or four places
const HANDLE = 0.5 * Math.PI; // rad, the two big levers
const LATCHED = 0.0014; // m a key sits in when it is on
const PRESSED = 0.0034; // m it goes in under the finger
const MOVE_K = 16; // 1/s
const PRESS_K = 45; // 1/s, down
const SPRING_K = 11; // 1/s, and back up
const FLASH_K = 4.5; // 1/s

const count = SHAPES.length;
const goal = new Float32Array(count); // rad or m, whichever the control does
const now = new Float32Array(count);
const push = new Float32Array(count); // 0..1, how far in it is under the finger
const flash = new Float32Array(count); // 0..1, what is left of the light it gave when it worked
const on = new Float32Array(count);
const glow = new Float32Array(count);
const known = new Float32Array(count); // 1 once it has been tried
let pointed = -1; // index under the pointer
let held = -1; // and the one it has hold of
let moving = true;

const middle = (i: number) => new Vector3(...SHAPES[i].min).add(new Vector3(...SHAPES[i].max)).multiplyScalar(0.5);
/** Up along the panel a control is set in. Its axis leans toward the crew. */
const upOf = (i: number) => new Vector3(...SHAPES[i].axis).cross(new Vector3(1, 0, 0)).normalize();
/** rad between a lever as it was modelled and square to the panel, up positive. */
const LEVER = SHAPES.map((s, i) => {
  if (s.kind !== 'toggle') return 0;
  const arm = middle(i).sub(new Vector3(...s.pivot));
  return Math.atan2(arm.dot(upOf(i)), arm.dot(new Vector3(...s.axis)));
});
const isKey = SHAPES.map((s) => s.kind === 'key');

const AS = { knob: MADE.turned, rotary: MADE.turned, key: MADE.key, toggle: MADE.lever, vent: MADE.asPainted } as const;
SHAPES.forEach((s, i) => {
  const column = (row: number) => (row * POSE_WIDTH + i + 1) * 4;
  pose.set([...s.pivot, 0], column(0));
  pose.set([...(s.kind === 'toggle' ? [1, 0, 0] : s.axis), 0], column(1));
  pose.set([...s.axis, 0], column(2));
  pose.set([0, 0, 0, AS[s.kind]], column(3));
  pose.set([...(s.kind === 'toggle' ? new Vector3(...s.pivot) : middle(i)).toArray(), 0], column(4));
  pose.set([...s.size.map((v) => v / 2), 0], column(5));
});
// And the collars of the levers, which are made and never move.
pose.set([0, 0, 1, 0], (POSE_WIDTH * 2 - 1) * 4);
pose.set([...PANES[0].normal, 0], (POSE_WIDTH * 3 - 1) * 4);
pose.set([0.5, 0, 0, MADE.plate], (POSE_WIDTH * 4 - 1) * 4);

/** Works out where everything should be standing. On a click or a setting changing, not per frame. */
function arrange(): void {
  const { tried } = useLogbook.getState();
  SHAPES.forEach((s, i) => {
    const at = standing(s.id);
    const act = CONTROLS[s.id].act;
    on[i] = at === null || turns(CONTROLS[s.id]) ? 0.5 : at;
    known[i] = tried.includes(s.id) ? 1 : 0;
    if (s.kind === 'key') goal[i] = on[i] === 1 ? LATCHED : 0;
    // Clockwise is more, seen from the seat, and that is backwards about an axis pointing at you.
    else if (s.kind === 'toggle') goal[i] = at === 0 ? LEVER[i] + 0.42 : LEVER[i] - 0.42;
    else goal[i] = ((at ?? 0.5) - 0.5) * -(s.kind === 'rotary' ? HANDLE : 'dial' in act ? TURN : SELECT);
  });
  moving = true;
}

function animate(): void {
  if (!moving) return;
  const dt = frameClock.delta;
  const k = 1 - Math.exp(-MOVE_K * dt);
  const down = 1 - Math.exp(-PRESS_K * dt);
  const up = Math.exp(-SPRING_K * dt);
  const fade = Math.exp(-FLASH_K * dt);
  moving = false;
  for (let i = 0; i < count; i++) {
    const wanted = i === pointed || i === held ? 1 : 0;
    now[i] += (goal[i] - now[i]) * k;
    if (i === held) push[i] += (1 - push[i]) * down;
    else push[i] *= up;
    flash[i] *= fade;
    glow[i] += (wanted - glow[i]) * k;
    if (Math.abs(goal[i] - now[i]) > 1e-5 || i === held || push[i] > 0.01 || flash[i] > 0.01 || Math.abs(wanted - glow[i]) > 0.01) moving = true;
    const c = (i + 1) * 4;
    pose[c + 3] = isKey[i] ? 0 : now[i];
    pose[POSE_WIDTH * 4 + c + 3] = (isKey[i] ? now[i] : 0) + push[i] * PRESSED;
    pose[POSE_WIDTH * 8 + c + 3] = glow[i];
    pose[POSE_WIDTH * 12 + c] = on[i];
    pose[POSE_WIDTH * 12 + c + 1] = flash[i];
    pose[POSE_WIDTH * 12 + c + 2] = known[i];
  }
  poseMap.needsUpdate = true;
}

// --- Finding what is pointed at. Boxes, not triangles: two hundred of these are nothing.

const SLACK = 0.0012; // m, so that a 7mm key does not have to be hit dead on
const BOXES = [
  ...SHAPES.map((s) => new Box3(new Vector3(...s.min), new Vector3(...s.max)).expandByScalar(SLACK)),
  ...PANES.map((p) => {
    const up = new Vector3(0, p.normal[2], -p.normal[1]).multiplyScalar(p.h / 2);
    const across = new Vector3(p.w / 2, 0, 0);
    const at = new Vector3(...p.at);
    return new Box3().setFromPoints([at.clone().add(up).add(across), at.clone().sub(up).sub(across)]).expandByScalar(0.0005);
  }),
];
/** m, over everything on the lower panel and under everything on the other. */
const LOWER = 1.7;
const onLower = BOXES.map((b) => b.max.y < LOWER);
/** The panel that the lower ones are in. From up there all of it is one thing: something to come closer to. */
const DESK = BOXES.length;
BOXES.push(BOXES.filter((_, i) => onLower[i]).reduce((all, b) => all.union(b), new Box3()));
const fromAfar = (): boolean => !lookingDown() && look.zoom > 0.9;
const _inverse = new Matrix4();
const _ray = new Ray();
const _hit = new Vector3();

function pick(this: Mesh, caster: Raycaster, hits: Intersection[]): void {
  const { view, phase } = useGame.getState();
  if (view !== 'first' || phase === 'page' || phase === 'boot') return;
  _inverse.copy(this.matrixWorld).invert();
  _ray.copy(caster.ray).applyMatrix4(_inverse);
  let best = -1;
  let distance = Infinity;
  for (let i = 0; i < DESK; i++) {
    if (!_ray.intersectBox(BOXES[i], _hit)) continue;
    const d = _hit.distanceTo(_ray.origin);
    if (d < distance) {
      distance = d;
      best = i;
    }
  }
  // It stands on a slope, so its box is over some of what is on it: only where there is nothing else.
  if (best < 0 ? _ray.intersectBox(BOXES[DESK], _hit) : onLower[best] && fromAfar()) {
    if (best < 0) distance = _hit.distanceTo(_ray.origin);
    best = DESK;
  }
  if (best >= 0) hits.push({ distance, point: _ray.at(distance, new Vector3()).applyMatrix4(this.matrixWorld), object: this, instanceId: best });
}

/** The strip along the top of the panel: one lamp for each section, by where along it the pointer is. */
const STRIP = 8; // in PANES
const lampAt = (e: ThreeEvent<MouseEvent>): number => {
  const p = PANES[STRIP];
  const x = _hit.copy(e.point).applyMatrix4(_inverse.copy(e.eventObject.matrixWorld).invert()).x;
  return Math.min(Math.max(Math.floor(((x - p.at[0]) / p.w + 0.5) * SECTIONS.length), 0), SECTIONS.length - 1);
};

const setCursor = (): void => {
  document.body.style.cursor = held >= 0 && turns(CONTROLS[SHAPES[held].id]) ? 'grabbing' : pointed >= 0 && turns(CONTROLS[SHAPES[pointed].id]) ? 'grab' : drag.busy ? 'pointer' : '';
};

function point(index: number, lamp = 0): void {
  if (index === DESK && !fromAfar()) index = -1; // Close to, it is only what the keys are in.
  const control = index < count ? index : -1;
  if (pointed !== control) moving = true;
  pointed = control;
  drag.busy = index >= 0;
  setCursor();
  const hover = index < 0 ? null : index === DESK ? 'd0' : index < count ? `c${SHAPES[index].id}` : index - count === STRIP ? `s${lamp}` : `p${index - count}`;
  if (useCockpit.getState().hover !== hover) useCockpit.setState({ hover });
}

/** Leans in on something so high and so wide, until it fills most of the window; the same again leans back out. */
function closeUp(x: number, y: number, z: number, h: number, w: number): void {
  const eye = VIEWS.first;
  const dx = x - SEAT.x - eye.dx - switches.seatSide.value;
  const dy = y - SEAT.y - eye.dy - switches.seatHeight.value;
  const dz = z - SEAT.z - eye.dz + switches.seatReach.value;
  const flat = Math.hypot(dx, dz);
  const half = Math.max(h, w / lens.aspect) / 2 / Math.hypot(flat, dy);
  // Never quite as wide as sitting back is: that would be the end of leaning in.
  leanTo(Math.atan2(-dx, -dz), Math.atan2(dy, flat) - lens.pitch, Math.min(half / 0.7 / Math.tan(lens.fov / 2), 0.95));
}
/**
 * All of the lower panel. Its near end is right under the chin and its far end is not, so what is
 * in the middle of the picture is nearer than its middle, and it is looked at a little from the
 * left, or it would stand askew.
 */
const lookDown = (): void => closeUp(-0.09, 1.6, -2.4, 0.5, 0.4);
const inspect = (index: number): void => closeUp(...PANES[index].at, PANES[index].h, PANES[index].w);

// --- Pointing one out: `pointOut` in `store/useCockpit.ts`.

/** The ring that is put round it, a thing on the page: `ui/Tour.tsx`. */
export const mark = createRef<HTMLDivElement>();
const ROOM = 0.2; // m of panel round the one it is about
const MIDDLES = SHAPES.map((_, i) => middle(i));
const SIZES = SHAPES.map((s) => Math.max(s.max[0] - s.min[0], s.max[1] - s.min[1], 0.012));
let marked = -1;
let leaning = false;
function showOne(): void {
  const { shown } = useCockpit.getState();
  marked = shown ? SHAPES.findIndex((s) => s.id === shown.id) : -1;
  moving = true;
  // Back from the last one. Or a second look at the same one would be a look away from it.
  if (leaning) lookAhead();
  leaning = shown?.near ?? false;
  if (!leaning) return;
  if (marked < 0) return lookDown();
  const { x, y, z } = MIDDLES[marked];
  closeUp(x, y, z, ROOM, ROOM);
}
/** Once a frame, for as long as there is one: the head may be on its way there. */
function keepRound(cabin: Mesh, camera: PerspectiveCamera, width: number, height: number): void {
  const el = mark.current;
  if (!el) return;
  const there = marked >= 0 && useGame.getState().view === 'first' && useGame.getState().phase !== 'page';
  if (there) {
    _hit.copy(MIDDLES[marked]).applyMatrix4(cabin.matrixWorld);
    const far = _hit.distanceTo(camera.position);
    _hit.project(camera);
    // In fours: the ring is laid out afresh each time it changes.
    const wide = Math.max(Math.round((SIZES[marked] * 1.9 * camera.projectionMatrix.elements[5] * height) / 2 / far / 4) * 4, 32);
    el.style.transform = `translate(${((_hit.x + 1) * width) / 2}px, ${((1 - _hit.y) * height) / 2}px)`;
    if (el.dataset.wide !== String(wide)) {
      el.dataset.wide = String(wide);
      el.style.setProperty('--wide', `${wide}px`);
    }
  }
  const on = there && _hit.z < 1 ? 'true' : 'false';
  if (el.dataset.on !== on) el.dataset.on = on;
}

/** Further than this between press and release was a look around, not a click. */
const DRAG = 5; // px
/** Of dragging, up or to the right, for each click a knob turns. */
const NOTCH = 15; // px
const FEEL = { key: 'key', knob: 'knob', toggle: 'toggle', rotary: 'big', vent: 'big' } as const;
let travel = 0; // px since the last click of the knob
let turned = false; // it has been turned by dragging, so letting go is not one more click

function actuate(index: number, way: 1 | -1): void {
  flash[index] = push[index] = 1;
  moving = true;
  operate(SHAPES[index].id, way, FEEL[SHAPES[index].kind]);
}

function grab(e: ThreeEvent<PointerEvent>): void {
  turned = false;
  if (e.instanceId === undefined || e.button !== 0) return;
  e.stopPropagation();
  point(e.instanceId, lampAt(e)); // A finger arrives without hovering first.
  if (e.instanceId >= count) return;
  held = e.instanceId;
  travel = 0;
  moving = true;
  drag.held = true; // Before the window hears of it, and takes it for a look around.
  setCursor();
  navigator.vibrate?.(8);
  addEventListener('pointermove', haul);
  for (const end of ['pointerup', 'pointercancel', 'blur']) addEventListener(end, release);
}

function haul(e: PointerEvent): void {
  if (held < 0 || !turns(CONTROLS[SHAPES[held].id])) return;
  travel += e.movementX - e.movementY;
  while (Math.abs(travel) >= NOTCH) {
    const way = travel > 0 ? 1 : -1;
    travel -= way * NOTCH;
    turned = true;
    actuate(held, way);
  }
}

function release(): void {
  held = -1;
  drag.held = false;
  moving = true;
  setCursor();
  removeEventListener('pointermove', haul);
  for (const end of ['pointerup', 'pointercancel', 'blur']) removeEventListener(end, release);
}

function work(e: ThreeEvent<MouseEvent>, way: 1 | -1): void {
  const index = e.instanceId;
  if (index === undefined || e.delta > DRAG || turned) return;
  e.stopPropagation();
  if (index === DESK) {
    if (!fromAfar()) return;
    lookDown();
    point(-1);
  } else if (index < count) actuate(index, e.nativeEvent.shiftKey ? -1 : way);
  else if (index - count === STRIP) useGame.getState().open(SECTIONS[lampAt(e)].id);
  else if (!readPane(index - count)) inspect(index - count);
}

// --- Lettering, on the keys and beside everything else.

const CELL_W = 128; // px
const CELL_H = 48; // px
const COLUMNS = 12;
/** m round a control that its shadow may fall on. */
const SHADE = 0.013;
const ABOVE_THE_SHELF = 1.77; // m

function letter(): { geometry: BufferGeometry; material: ShaderMaterial } {
  const rows = Math.ceil(count / COLUMNS);
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL_W;
  canvas.height = rows * CELL_H;
  const ctx = canvas.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  const position: number[] = [];
  const uv: number[] = [];
  const part: number[] = [];
  const own: number[] = [];
  const ground: number[] = [];
  const index: number[] = [];
  /** @param corner what the shader is told at each. @param on the part it rides on. */
  const quad = (at: Vector3, up: Vector3, w: number, h: number, i: number, on: number, corner: (x: number, y: number) => { uv?: [number, number]; ground?: [number, number, number, number] }) => {
    const first = position.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = at.clone().addScaledVector(up, (y * h) / 2);
      position.push(p.x + (x * w) / 2, p.y, p.z);
      const is = corner(x, y);
      uv.push(...(is.uv ?? [0, 0]));
      ground.push(...(is.ground ?? [0, 0, 0, 0]));
      part.push(on);
      own.push(i + 1);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };

  // Under everything there is to press: its shadow, the gap round it, and round a knob its scale.
  SHAPES.forEach((s, i) => {
    const axis = new Vector3(...s.axis);
    const at = (s.kind === 'toggle' ? new Vector3(...s.pivot) : middle(i)).addScaledVector(axis, -s.size[2] / 2 + 0.0004);
    const round = s.kind !== 'key';
    const [w, h] = [s.size[0] + SHADE * 2, s.size[1] + SHADE * 2];
    const { act } = CONTROLS[s.id];
    const places = s.kind !== 'knob' ? 0 : 'dial' in act ? 8 : turns(CONTROLS[s.id]) ? 4 : 0;
    quad(at, upOf(i), w, h, i, 0, (x, y) => ({ ground: [(x * w) / 2, (y * h) / 2, round ? 1 : 2, places] }));
  });

  SHAPES.forEach((s, i) => {
    const mark = markOf(s.id);
    const [cx, cy] = [((i % COLUMNS) + 0.5) * CELL_W, (Math.floor(i / COLUMNS) + 0.5) * CELL_H];
    // As large as the key allows, which is what a hand looking for it needs.
    ctx.font = `700 ${Math.min(42, (CELL_W - 10) / (mark.length * 0.6))}px ui-monospace, Consolas, monospace`;
    ctx.fillText(mark, cx, cy + 1, CELL_W - 6);

    const key = s.kind === 'key';
    const axis = new Vector3(...s.axis);
    const up = upOf(i);
    const at = middle(i);
    const [wide, tall, deep] = s.size;
    let [w, h] = [Math.min(wide * 0.92, 0.0185), 0];
    if (key) {
      h = Math.min(w / (CELL_W / CELL_H), tall * 0.9);
      if (mark.length < 3) h = w = Math.min(wide, tall) * 0.94;
      at.addScaledVector(axis, deep / 2 + 0.0002);
    } else {
      // Larger on the front panel, which is read from further away: as wide as the strip of metal it stands on.
      const front = s.kind === 'knob' && s.pivot[1] > ABOVE_THE_SHELF;
      w = front ? 0.026 : s.kind === 'rotary' ? 0.03 : s.kind === 'vent' ? 0.02 : 0.0165;
      h = w / (CELL_W / CELL_H);
      const reach = s.kind === 'vent' ? 0.03 : s.kind === 'toggle' ? 0.0125 : (Math.max(wide, tall) / 2) * 1.38 + h * (front ? 0.42 : 0.6);
      at.copy(new Vector3(...s.pivot)).addScaledVector(axis, s.kind === 'toggle' ? 0.0012 : -deep / 2 + 0.0012).addScaledVector(up, reach);
    }
    const span = mark.length < 3 ? CELL_H / 2 : CELL_W / 2;
    quad(at, up, w, h, i, key ? i + 1 : 0, (x, y) => ({ uv: [(cx + x * span) / canvas.width, 1 - (cy - (y * CELL_H) / 2) / canvas.height] }));
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('_part', new Float32BufferAttribute(part, 1));
  geometry.setAttribute('own', new Float32BufferAttribute(own, 1));
  geometry.setAttribute('ground', new Float32BufferAttribute(ground, 4));
  geometry.setIndex(index);
  const map = new CanvasTexture(canvas);
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 8;
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    // Written over, the picture keeps no alpha: `Effects.tsx` leaves that alone, and the names stay sharp.
    blending: CustomBlending,
    blendSrc: SrcAlphaFactor,
    blendDst: OneMinusSrcAlphaFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneMinusSrcAlphaFactor,
    uniforms: { map: { value: map }, poseMap: { value: poseMap } },
    vertexShader: /* glsl */ `
      ${POSE_GLSL}
      varying vec2 vUv;
      attribute float own;
      attribute vec4 ground;
      varying vec4 vGround;
      varying vec3 vSize;
      varying float vOn;
      varying float vKnown;
      void main() {
        vec3 n = vec3(0.0, 1.0, 0.0);
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(posed(position, n), 1.0);
        vOn = _part < 0.5 ? 0.5 : vState.y;
        int i = int(own + 0.5);
        vKnown = texelFetch(poseMap, ivec2(i, 3), 0).z;
        vGround = ground;
        vSize = texelFetch(poseMap, ivec2(i, 5), 0).xyz;
        // Pressed in, it stands out less and throws less of a shadow.
        vSize.z = max(vSize.z * 2.0 - texelFetch(poseMap, ivec2(i, 1), 0).w, 0.0003);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      varying vec2 vUv;
      varying float vOn;
      varying float vKnown;
      varying vec3 vState;
      varying vec4 vGround;
      varying vec3 vSize;
      float outside(vec2 p) {
        if (vGround.z < 1.5) return length(p) - vSize.x;
        vec2 q = abs(p) - vSize.xy + 0.0014;
        return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.0014;
      }
      void main() {
        if (vGround.z > 0.5) {
          // The light in here comes from under the hood, so all of them throw theirs down the panel.
          vec2 p = vGround.xy;
          float high = min(vSize.z, 0.016);
          float soft = 0.0009 + high * 0.30;
          float dark = 0.80 * (1.0 - smoothstep(-soft, soft, outside(p + vec2(0.0, high * 0.42))));
          float gap = max(outside(p), 0.0);
          dark = max(dark, 0.92 * exp(-gap / 0.0009));
          float white = 0.0;
          if (vGround.w > 0.5) {
            // A stroke for every place it can stand in.
            float r = length(p);
            float step_ = ${(TURN / 8).toFixed(4)} * 8.0 / vGround.w * (vGround.w > 5.0 ? 1.0 : ${(SELECT / TURN).toFixed(4)});
            float turn = atan(p.x, p.y);
            float off = abs(fract(turn / step_ + (mod(vGround.w, 2.0) > 0.5 ? 0.0 : 0.5)) - 0.5) * step_ * r;
            float fine = fwidth(r);
            white = (1.0 - smoothstep(0.00022, 0.00022 + fine, off)) * step(abs(turn), step_ * vGround.w * 0.5 + 0.05)
              * smoothstep(1.13, 1.13 + fine / vSize.x, r / vSize.x) * (1.0 - smoothstep(1.32, 1.32 + fine / vSize.x, r / vSize.x)) * 0.62;
          }
          gl_FragColor = vec4(vec3(0.66) * white / max(white + dark * (1.0 - white), 1e-3), white + dark * (1.0 - white));
          #include <colorspace_fragment>
          return;
        }
        float ink = texture2D(map, vUv, -0.8).a;
        // On is lit yellow, and the rest is white: a little dull for as long as nobody has tried it. So the panel lights up as it is explored.
        vec3 c = vOn > 0.75 ? vec3(1.0, 0.60, 0.05) : vec3(0.94, 0.92, 0.88) * mix(0.72, 1.0, vKnown);
        gl_FragColor = vec4(c * 0.82 + vState.x * 0.4 + vState.z, ink);
        #include <colorspace_fragment>
      }
    `,
  });
  return { geometry, material };
}
const LETTERING = letter();

export function Cockpit({ geometry, visible }: { geometry: BufferGeometry; visible: boolean }) {
  const cabin = useRef<Mesh>(null);
  useEffect(() => {
    arrange();
    const stops = [useCockpit.subscribe((s, was) => s.hover === was.hover && arrange()), useSettings.subscribe(arrange), useGame.subscribe(arrange), useLogbook.subscribe(arrange), useCockpit.subscribe((s, was) => s.shown !== was.shown && showOne())];
    return () => {
      stops.forEach((stop) => stop());
      release();
      point(-1);
    };
  }, []);
  // Nothing is under the pointer in a view with no cockpit in it, and no event says so.
  useEffect(() => {
    if (!visible) point(-1);
  }, [visible]);
  useFrame(({ camera, size }) => {
    animate();
    if (cabin.current && (marked >= 0 || mark.current?.dataset.on === 'true')) keepRound(cabin.current, camera as PerspectiveCamera, size.width, size.height);
  });
  const events = useMemo(
    () => ({
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation(); // What is in front is what is being pointed at.
        if (held < 0) point(e.buttons ? -1 : (e.instanceId ?? -1), lampAt(e));
      },
      onPointerOut: () => held < 0 && point(-1),
      onPointerDown: grab,
      onClick: (e: ThreeEvent<MouseEvent>) => work(e, 1),
      // Beside it: that was enough of the lower panel.
      onPointerMissed: () => lookingDown() && look.zoom < 0.99 && lookAhead(),
      onContextMenu: (e: ThreeEvent<MouseEvent>) => {
        e.nativeEvent.preventDefault();
        work(e, -1);
      },
    }),
    [],
  );
  return (
    <>
      {/* Before the panel behind them. Close to, painting that first and then covering it took 4 ms. */}
      <mesh ref={cabin} name="controls" geometry={geometry} material={MATERIALS.controls} raycast={pick} renderOrder={-3} frustumCulled={false} visible={visible} {...events} />
      <mesh geometry={LETTERING.geometry} material={LETTERING.material} renderOrder={-1} frustumCulled={false} visible={visible} />
    </>
  );
}
