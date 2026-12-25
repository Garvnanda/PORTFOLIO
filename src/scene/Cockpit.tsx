import { useEffect, useMemo } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  Box3, BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearMipmapLinearFilter, Matrix4, Ray, ShaderMaterial, Vector3,
  type Intersection, type Mesh, type Raycaster,
} from 'three';
import { CONTROLS } from '../content/cockpit';
import { SECTIONS } from '../content/portfolio';
import { drag, leanTo, lens } from '../sim/look';
import { markOf, operate, readPane, standing, turns, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useSettings } from '../store/useSettings';
import { MATERIALS, PANES, pose, POSE_GLSL, POSE_WIDTH, poseMap, SHAPES } from './aircraft';
import { frameClock } from './frameClock';
import { switches } from './switches';
import { headBack, SEAT, VIEWS } from './views';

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

SHAPES.forEach((s, i) => {
  const column = (row: number) => (row * POSE_WIDTH + i + 1) * 4;
  pose.set([...s.pivot, 0], column(0));
  pose.set([...(s.kind === 'toggle' ? [1, 0, 0] : s.axis), 0], column(1));
  pose.set([...s.axis, 0], column(2));
});

/** Works out where everything should be standing. On a click or a setting changing, not per frame. */
function arrange(): void {
  SHAPES.forEach((s, i) => {
    const at = standing(s.id);
    const act = CONTROLS[s.id].act;
    on[i] = at === null || turns(CONTROLS[s.id]) ? 0.5 : at;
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
  for (let i = 0; i < BOXES.length; i++) {
    if (!_ray.intersectBox(BOXES[i], _hit)) continue;
    const d = _hit.distanceTo(_ray.origin);
    if (d < distance) {
      distance = d;
      best = i;
    }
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
  const control = index < count ? index : -1;
  if (pointed !== control) moving = true;
  pointed = control;
  drag.busy = index >= 0;
  setCursor();
  const hover = index < 0 ? null : index < count ? `c${SHAPES[index].id}` : index - count === STRIP ? `s${lamp}` : `p${index - count}`;
  if (useCockpit.getState().hover !== hover) useCockpit.setState({ hover });
}

/** Leans in until a pane fills most of the window; the same pane again leans back out. */
function inspect(index: number): void {
  const p = PANES[index];
  const eye = VIEWS.first;
  const dx = p.at[0] - SEAT.x - eye.dx;
  const dy = p.at[1] - SEAT.y - eye.dy - switches.seatHeight.value;
  const reach = p.at[2] - SEAT.z - eye.dz + switches.seatReach.value;
  // Where the head will be depends on how far down it ends up looking, so go round once.
  const near = Math.atan2(dy, Math.hypot(dx, reach)) + eye.pitch;
  const dz = reach - headBack(switches.guide.value, -near);
  const flat = Math.hypot(dx, dz);
  const half = Math.max(p.h, p.w / lens.aspect) / 2 / Math.hypot(flat, dy);
  leanTo(Math.atan2(-dx, -dz), Math.atan2(dy, flat) + eye.pitch, half / 0.7 / Math.tan(lens.fov / 2));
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
  if (index < count) actuate(index, e.nativeEvent.shiftKey ? -1 : way);
  else if (index - count === STRIP) useGame.getState().open(SECTIONS[lampAt(e)].id);
  else if (!readPane(index - count)) inspect(index - count);
}

// --- Lettering, on the keys and beside everything else.

const CELL_W = 128; // px
const CELL_H = 48; // px
const COLUMNS = 12;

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
  const index: number[] = [];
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
    const size = new Vector3(...s.max).sub(new Vector3(...s.min));
    // Extents along the panel rather than along the world.
    const tall = Math.abs(size.y * up.y) + Math.abs(size.z * up.z);
    const deep = Math.abs(size.y * axis.y) + Math.abs(size.z * axis.z);
    let [w, h] = [Math.min(size.x * 0.92, 0.016), 0];
    if (key) {
      h = w / (CELL_W / CELL_H);
      if (mark.length < 3) h = w = Math.min(size.x, tall) * 0.8;
      at.addScaledVector(axis, deep * 0.5 - 0.0002);
      // A key's box leans with the panel, and its corner stands proud of its face.
      if (axis.z < 0.9 && axis.y < 0.999) at.addScaledVector(axis, -Math.abs(size.z * axis.z) * 0.5);
    } else {
      w = s.kind === 'rotary' ? 0.03 : s.kind === 'vent' ? 0.02 : 0.0155;
      h = w / (CELL_W / CELL_H);
      const reach = s.kind === 'vent' ? 0.03 : s.kind === 'toggle' ? 0.0125 : Math.min(size.x, 0.024) * 0.62 + h * 0.7;
      at.copy(new Vector3(...s.pivot));
      if (s.kind !== 'toggle') at.addScaledVector(axis, -deep * 0.5);
      at.addScaledVector(up, reach).addScaledVector(axis, 0.0012);
    }
    const span = mark.length < 3 ? CELL_H / 2 : CELL_W / 2;
    const first = position.length / 3;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = at.clone().addScaledVector(up, (y * h) / 2);
      position.push(p.x + (x * w) / 2, p.y, p.z);
      uv.push((cx + x * span) / canvas.width, 1 - (cy - (y * CELL_H) / 2) / canvas.height);
      part.push(key ? i + 1 : 0);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('_part', new Float32BufferAttribute(part, 1));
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
    uniforms: { map: { value: map }, poseMap: { value: poseMap } },
    vertexShader: /* glsl */ `
      ${POSE_GLSL}
      varying vec2 vUv;
      varying float vOn;
      void main() {
        vec3 n = vec3(0.0, 1.0, 0.0);
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(posed(position, n), 1.0);
        vOn = _part < 0.5 ? 0.5 : vState.y;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      varying vec2 vUv;
      varying float vOn;
      varying vec3 vState;
      void main() {
        float ink = texture2D(map, vUv).a;
        // Off is a dull amber, on is lit, and what has no on and off is plain white.
        vec3 c = vOn < 0.25 ? vec3(0.62, 0.34, 0.12) : vOn > 0.75 ? vec3(0.42, 1.0, 0.74) : vec3(0.72, 0.80, 0.80);
        gl_FragColor = vec4(c * 0.82 + vState.x * 0.4 + vState.z, ink);
        #include <colorspace_fragment>
      }
    `,
  });
  return { geometry, material };
}
const LETTERING = letter();

export function Cockpit({ geometry, visible }: { geometry: BufferGeometry; visible: boolean }) {
  useEffect(() => {
    arrange();
    const stops = [useCockpit.subscribe((s, was) => s.hover === was.hover && arrange()), useSettings.subscribe(arrange), useGame.subscribe(arrange)];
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
  useFrame(animate);
  const events = useMemo(
    () => ({
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation(); // What is in front is what is being pointed at.
        if (held < 0) point(e.buttons ? -1 : (e.instanceId ?? -1), lampAt(e));
      },
      onPointerOut: () => held < 0 && point(-1),
      onPointerDown: grab,
      onClick: (e: ThreeEvent<MouseEvent>) => work(e, 1),
      onContextMenu: (e: ThreeEvent<MouseEvent>) => {
        e.nativeEvent.preventDefault();
        work(e, -1);
      },
    }),
    [],
  );
  return (
    <>
      <mesh name="controls" geometry={geometry} material={MATERIALS.controls} raycast={pick} renderOrder={-2} frustumCulled={false} visible={visible} {...events} />
      <mesh geometry={LETTERING.geometry} material={LETTERING.material} renderOrder={-1} frustumCulled={false} visible={visible} />
    </>
  );
}
