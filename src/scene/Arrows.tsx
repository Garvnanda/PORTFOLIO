import { useFrame } from '@react-three/fiber';
import { AddEquation, BufferAttribute, BufferGeometry, Color, CustomBlending, CylinderGeometry, DoubleSide, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector4 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SUN } from '../palette';
import { clamp, damp, lerp } from '../sim/flightModel';
import { PADS } from '../sim/pad';
import { roofAt } from '../sim/site';
import { flight } from '../sim/state';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { atmosphere } from './atmosphere';
import { frameClock } from './frameClock';
import { switches } from './switches';

/**
 * The way to the next place, for whoever flies by hand and wants to be shown it: a line of
 * arrows running on ahead, under the line of sight and over the roofs, and a beam of light
 * standing on the pad, to be seen from the other end of town. One draw call.
 *
 * They follow the aircraft, and not the other way round. Turn off somewhere else, and they bend
 * after it; nothing here is ever read by anything that flies.
 */
const COUNT = 8;
const GAP = 20; // m between two of them
const FIRST = 30; // m ahead of the nose. Any nearer and it is on the windscreen.
const RUN = 15; // m/s, what they move on at
const BELOW = 5; // m under the eye, along the way
const OVER_ROOF = 5; // m
const OVER_DECK = 3; // m, where the last of them points
/** m up for every metre away, at most: over the roofs is where they lead, and in the window is where they are seen. */
const RISE = 0.09;
const LEAN = 0.72; // rad back from lying flat, or from behind each is a line
const BEAM = { radius: 1.4, height: 95 } as const; // m

/** One arrow, 3.4 m across, pointing along +Z: a dark one, and a smaller one in yellow on top of it. */
function chevron(which: number): BufferGeometry {
  const position: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  for (const [grow, up] of [[0.17, 0], [0, 0.02]]) {
    const first = position.length / 3;
    const [half, long, thick] = [1.7 + grow, 1.35, 0.82 + grow * 1.6];
    const tip = long * 0.5 + grow * 1.5;
    for (const [x, z] of [[-half, tip - long - grow * 0.6], [0, tip], [half, tip - long - grow * 0.6], [half, tip - long - thick], [0, tip - thick], [-half, tip - long - thick]]) {
      position.push(x, up, z);
      kind.push(which, grow === 0 ? 1 : 0);
    }
    for (const i of [0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4]) index.push(first + i);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 2));
  g.setIndex(index);
  return g;
}

function beam(): BufferGeometry {
  const g = new CylinderGeometry(BEAM.radius * 1.7, BEAM.radius, BEAM.height, 20, 1, true).translate(0, BEAM.height / 2, 0);
  g.deleteAttribute('uv');
  g.deleteAttribute('normal');
  const kind = new Float32Array(g.attributes.position.count * 2).fill(COUNT);
  g.setAttribute('kind', new BufferAttribute(kind, 2));
  return g;
}
const SHAPE = mergeGeometries([...Array.from({ length: COUNT }, (_, i) => chevron(i)), beam()]);

/** Where each is, and how much of it there is. The last is the beam. */
const at = Array.from({ length: COUNT + 1 }, () => new Vector4());
/** Which way each points: sine and cosine of its heading, and of how far it is tipped up. */
const way = Array.from({ length: COUNT }, () => new Vector4());

const MATERIAL = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  side: DoubleSide,
  // Light where there is light, and paint where the sky is brighter than any lamp.
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  uniforms: { at: { value: at }, way: { value: way }, clock: switches.clock, day: atmosphere.day, fogNear: atmosphere.fogNear, fogFar: atmosphere.fogFar },
  vertexShader: /* glsl */ `
    uniform vec4 at[${COUNT + 1}];
    uniform vec4 way[${COUNT}];
    uniform float clock;
    uniform float day;
    uniform float fogNear;
    uniform float fogFar;
    attribute vec2 kind;
    varying vec4 vLight;
    varying float vAcross;
    void main() {
      vec4 to = at[int(kind.x + 0.5)];
      vec3 p = position;
      vAcross = 0.0;
      if (kind.x < ${COUNT}.0 - 0.5) {
        vec4 w = way[int(kind.x + 0.5)];
        p = vec3(p.x, p.y * w.w + p.z * w.z, p.z * w.w - p.y * w.z);
        p = vec3(p.x * w.y + p.z * w.x, p.y, p.z * w.y - p.x * w.x);
        // As large as it is close by, further off as well.
        p *= max(1.0, distance(cameraPosition, to.xyz) / 95.0);
        vec3 paint = kind.y > 0.5 ? vec3(${new Color(SUN).toArray()}) * mix(1.15, 1.0, day) : vec3(0.004);
        vLight = vec4(paint, kind.y > 0.5 ? 1.0 : mix(0.35, 0.6, day)) * to.w;
      } else {
        float up = p.y / ${BEAM.height.toFixed(1)};
        // It shows the way there. Close enough to see the H, it would only be standing in front of it.
        float near = smoothstep(24.0, 85.0, distance(cameraPosition.xz, to.xz));
        float seen = to.w * near * pow(max(1.0 - up, 0.0), 1.5) * (0.85 + 0.15 * sin(clock * 2.0 - up * 9.0));
        vLight = vec4(vec3(1.0, 0.6, 0.1) * seen * mix(0.5, 0.8, day), seen * mix(0.12, 0.9, day));
        // The beam is thickest through its middle and has no edge.
        vec2 out2 = normalize(p.xz);
        vec2 eye = normalize(cameraPosition.xz - to.xz);
        vAcross = 1.0 - abs(dot(out2, eye));
        // Never thinner than a finger held at arm's length, however far off.
        p.xz *= max(1.0, distance(cameraPosition.xz, to.xz) * 0.0045);
      }
      p += to.xyz;
      vec4 view = viewMatrix * vec4(p, 1.0);
      // Lamps carry further through haze than what they stand on.
      vLight *= 1.0 - smoothstep(fogNear * 1.6, fogFar * 1.6, -view.z);
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec4 vLight;
    varying float vAcross;
    void main() {
      float middle = 1.0 - vAcross;
      gl_FragColor = vLight * middle * middle;
    }
  `,
});

/** The roofs along the way, felt out ahead at fixed distances: how high the arrows have to be there. */
const STATIONS = 26;
const EVERY = 8; // m
const SLOPE = 0.45; // m up for every metre along
const over = new Float32Array(STATIONS);
const want = new Float32Array(STATIONS);

/** The way there: off the nose, and round to the pad. */
const from = { x: 0, z: 0, bx: 0, bz: 0, toX: 0, toZ: 0, long: 1 };
const spot = { x: 0, z: 0, dx: 0, dz: 0 };
function along(s: number): void {
  const u = clamp(s / from.long, 0, 1);
  const v = 1 - u;
  spot.x = v * v * from.x + 2 * v * u * from.bx + u * u * from.toX;
  spot.z = v * v * from.z + 2 * v * u * from.bz + u * u * from.toZ;
  spot.dx = 2 * v * (from.bx - from.x) + 2 * u * (from.toX - from.bx);
  spot.dz = 2 * v * (from.bz - from.z) + 2 * u * (from.toZ - from.bz);
}
/** m above the streets, so far along. */
function heightAt(s: number, deck: number): number {
  const i = clamp(s / EVERY, 0, STATIONS - 1.001);
  const a = Math.floor(i);
  const clear = lerp(over[a], over[a + 1], i - a);
  // The last stretch goes down to the deck.
  const up = Math.min(Math.max(flight.pos.y - BELOW, clear, deck + OVER_DECK), flight.pos.y - BELOW + s * RISE);
  return lerp(Math.min(deck + OVER_DECK, up), up, clamp((from.long - s) / 60, 0, 1));
}

let there = 0; // 0..1
let gone = 0; // m, how far they have moved on

export function Arrows() {
  useFrame(() => {
    const dt = frameClock.delta;
    const { phase, pad } = useGame.getState();
    const { auto, arrows } = useCockpit.getState();
    const on = phase === 'flying' && !auto && arrows && !flight.onGround;
    there = damp(there, on ? 1 : 0, 4, dt);
    const to = PADS[pad];
    if (on) at[COUNT].set(to.x, to.elevation, to.z, there);
    else at[COUNT].w = there;
    if (there < 0.01) {
      for (let i = 0; i < COUNT; i++) at[i].w = 0;
      return;
    }

    const { x, z } = flight.pos;
    const far = Math.sqrt((to.x - x) ** 2 + (to.z - z) ** 2);
    const ahead = Math.min(far * 0.5, 80);
    from.x = x;
    from.z = z;
    from.bx = x + Math.sin(flight.heading) * ahead;
    from.bz = z + Math.cos(flight.heading) * ahead;
    from.toX = to.x;
    from.toZ = to.z;
    from.long = Math.max((ahead + far + Math.sqrt((to.x - from.bx) ** 2 + (to.z - from.bz) ** 2)) / 2, 1);

    for (let i = 0; i < STATIONS; i++) {
      along(i * EVERY);
      const roof = roofAt(spot.x, spot.z);
      want[i] = roof > 1.5 && roof > to.elevation + 1 ? roof + OVER_ROOF : 0;
    }
    // Up to a roof in good time, and down from it no faster.
    for (let i = 1; i < STATIONS; i++) want[i] = Math.max(want[i], want[i - 1] - EVERY * SLOPE);
    for (let i = STATIONS - 2; i >= 0; i--) want[i] = Math.max(want[i], want[i + 1] - EVERY * SLOPE);
    for (let i = 0; i < STATIONS; i++) over[i] = damp(over[i], want[i], 3, dt);

    gone = (gone + RUN * dt) % GAP;
    const last = FIRST + COUNT * GAP;
    for (let i = 0; i < COUNT; i++) {
      const s = FIRST + i * GAP + gone;
      const y = heightAt(s, to.elevation);
      const tip = Math.atan((heightAt(s + 4, to.elevation) - y) / 4) + LEAN;
      along(s);
      const heading = Math.atan2(spot.dx, spot.dz);
      // Out of nothing at the near end and the far one, and none past the pad.
      const seen = clamp((s - FIRST) / 14, 0, 1) * clamp((last - s) / 50, 0, 1) * clamp((from.long - s) / 8, 0, 1);
      at[i].set(spot.x, y, spot.z, seen * there);
      way[i].set(Math.sin(heading), Math.cos(heading), Math.sin(tip), Math.cos(tip));
    }
  });
  return <mesh name="arrows" geometry={SHAPE} material={MATERIAL} frustumCulled={false} renderOrder={2} />;
}
