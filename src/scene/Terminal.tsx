import { useMemo } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  BufferGeometry, CanvasTexture, Color, DataTexture, LinearMipmapLinearFilter, MeshLambertMaterial, NearestFilter, NoColorSpace, PlaneGeometry, ShaderMaterial,
} from 'three';
import { playSwitch } from '../audio/sound';
import { reducedMotion } from '../device';
import { SUN } from '../palette';
import { DECK, distanceTo, PADS } from '../sim/pad';
import { flight } from '../sim/state';
import { useGame } from '../store/useGame';
import { atmosphere } from './atmosphere';
import { HALL } from './city';
import { frameClock } from './frameClock';
import { CITY_LIGHT, cityUniforms } from './glsl';
import { weather } from './surface';
import { switches } from './switches';
import { COLUMNS, ROWS } from './board';
import { BOARD, BOARD_SIZE, BOARDS, building, windows } from './terminalPlan';

/** The four terminals: see `terminalPlan.ts`. Here is what they look like, and the clicking. */

// --- The flaps -------------------------------------------------------------

/** Every sign the boards need, and enough others to run through on the way to them. Blank is first. */
const SIGNS = [...new Set([' ', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', ...BOARDS.flat().flatMap((r) => [...r.text])])];
const SHEET = { columns: 10, rows: Math.ceil(SIGNS.length / 10), w: 88, h: 128 } as const; // px

function signs(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET.columns * SHEET.w;
  canvas.height = SHEET.rows * SHEET.h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = "700 104px 'Helvetica Neue', Helvetica, Arial, sans-serif";
  SIGNS.forEach((sign, i) => {
    ctx.save();
    ctx.translate((i % SHEET.columns) * SHEET.w + SHEET.w / 2, Math.floor(i / SHEET.columns) * SHEET.h + 101);
    ctx.scale(Math.min(1, (SHEET.w * 0.8) / ctx.measureText(sign).width), 1);
    ctx.fillText(sign, 0, 0);
    ctx.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return texture;
}

/** One texel a flap: which sign, whether it is the lesser half of its row, and whether it is in yellow. */
function text(): DataTexture {
  const data = new Uint8Array(COLUMNS * ROWS * PADS.length * 4);
  BOARDS.flat().forEach(({ text, less, gold }, row) => {
    for (let i = 0; i < COLUMNS; i++) {
      data[(row * COLUMNS + i) * 4] = SIGNS.indexOf(text[i] ?? ' ');
      data[(row * COLUMNS + i) * 4 + 1] = i >= less[0] && i < less[1] ? 255 : 0;
      data[(row * COLUMNS + i) * 4 + 2] = gold ? 255 : 0;
    }
  });
  const texture = new DataTexture(data, COLUMNS, ROWS * PADS.length);
  texture.minFilter = texture.magFilter = NearestFilter;
  texture.needsUpdate = true;
  return texture;
}

/** s since each began to turn. Long past, it stands still. */
const DONE = 99;
const SINCE = PADS.map(() => ({ value: DONE }));
const POINTED = PADS.map(() => ({ value: -1 }));

const shared = { ...cityUniforms(), side: atmosphere.side, signs: { value: signs() }, cells: { value: text() } };
const flaps = (pad: number) => new ShaderMaterial({
  uniforms: { ...shared, pad: { value: pad }, since: SINCE[pad], pointed: POINTED[pad] },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vAt;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      vUv = uv;
      vAt = (modelMatrix * vec4(position, 1.0)).xyz;
      vN = mat3(modelMatrix) * normal;
      vec4 view = viewMatrix * vec4(vAt, 1.0);
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D signs;
    uniform sampler2D cells;
    uniform float pad;
    uniform float since;
    uniform float pointed;
    uniform vec3 side;
    varying vec2 vUv;
    varying vec3 vAt;
    varying vec3 vN;
    varying float vDepth;
    ${CITY_LIGHT}
    const vec2 GRID = vec2(${COLUMNS}.0, ${ROWS}.0);
    const vec2 SHEET = vec2(${SHEET.columns}.0, ${SHEET.rows}.0);

    /** How much of a sign is at this point of a flap. The slopes are handed over, or every edge between flaps is a seam. */
    float ink(float sign, vec2 at, vec2 dx, vec2 dy) {
      vec2 cell = vec2(mod(sign, SHEET.x), SHEET.y - 1.0 - floor(sign / SHEET.x));
      return textureGrad(signs, (cell + clamp(at, 0.02, 0.98)) / SHEET, dx / SHEET, dy / SHEET).r;
    }

    void main() {
      vec2 grid = vUv * GRID;
      vec2 cell = floor(grid);
      vec2 at = fract(grid);
      vec2 dx = dFdx(grid);
      vec2 dy = dFdy(grid);
      vec2 px = max(abs(dx) + abs(dy), 1e-4); // of a flap, to a pixel
      float row = GRID.y - 1.0 - cell.y;
      vec4 want = texelFetch(cells, ivec2(int(cell.x), int(row + pad * GRID.y + 0.5)), 0);
      float sign = floor(want.r * 255.0 + 0.5);

      // It runs through a few others first, and each flap has its own way to go.
      float chance = hash(vec2(cell.x * 1.7 + 3.0, row * 5.1 + pad));
      float flips = sign < 0.5 ? 0.0 : 5.0 + floor(chance * 11.0);
      float t = clamp((since - 0.1 - row * 0.09 - cell.x * 0.02) * 15.0, 0.0, flips);
      float n = floor(t);
      float s = t - n;
      float from = n >= flips ? sign : n < 0.5 ? 0.0 : 1.0 + floor(hash(vec2(cell.x + n * 7.3, row + pad * 9.0)) * 36.0);
      float to = n + 1.0 >= flips ? sign : 1.0 + floor(hash(vec2(cell.x + (n + 1.0) * 7.3, row + pad * 9.0)) * 36.0);

      // The upper half falls over the hinge, with the next sign on its back.
      float leaf = cos(s * 3.14159);
      float turned = 1.0;
      float letter;
      if (at.y > 0.5) {
        float y = 0.5 + (at.y - 0.5) / max(leaf, 0.001);
        bool falling = leaf > 0.0 && y < 1.0;
        letter = ink(falling ? from : to, vec2(at.x, falling ? y : at.y), dx, dy);
        turned = falling ? 0.55 + 0.45 * leaf : 1.0;
      } else {
        float y = 0.5 - (0.5 - at.y) / max(-leaf, 0.001);
        bool fallen = leaf < 0.0 && y > 0.0;
        letter = ink(fallen ? to : from, vec2(at.x, fallen ? y : at.y), dx, dy);
        turned = fallen ? 1.3 - 0.3 * -leaf : 1.0;
      }

      // Each is its own piece of plastic, a little off from the next, bent a little over its height.
      float half1 = at.y > 0.5 ? (at.y - 0.5) * 2.0 : at.y * 2.0;
      float tone = 0.75 + 0.5 * hash(cell + vec2(pad * 3.0, at.y > 0.5 ? 11.0 : 47.0));
      vec3 paint = side * tone * (0.65 + 0.6 * half1);
      vec3 white = mix(vec3(0.90, 0.88, 0.82), mix(side, vec3(0.90, 0.88, 0.82), 0.55), want.g);
      paint = mix(paint, mix(white, vec3(${new Color(SUN).toArray()}), want.b), letter);
      vec2 rim = min(at, 1.0 - at) - vec2(0.045, 0.03);
      vec2 on = clamp(rim / px + 0.5, 0.0, 1.0);
      float slit = clamp((abs(at.y - 0.5) - 0.010) / px.y + 0.5, 0.0, 1.0);
      paint = mix(vec3(0.002), paint, on.x * on.y * mix(0.35, 1.0, slit)) * turned;
      if (abs(row - pointed) < 0.5) paint = mix(paint, vec3(0.9), 0.14 * on.x * on.y);

      // The lamps hang in front of the top of it, one to every sixth of its width.
      float along = abs(fract(vUv.x * 6.0) - 0.5);
      float strip = (0.50 + 0.85 * vUv.y * vUv.y) * (0.90 + 0.22 * along * vUv.y);
      vec3 n3 = normalize(vN);
      float shade = 1.0 - 0.6 * smoothstep(0.62, 0.96, vUv.y); // by day the roof is over the top of it
      vec3 light = fill * 0.75 + sun * sunLight * max(dot(n3, sunDir), 0.0) * 0.55 * shade
        + vec3(1.0, 0.87, 0.68) * strip * (0.30 + 0.75 * lamps) + beams(vAt, n3);
      vec3 look = normalize(vAt - cameraPosition);
      vec3 c = paint * light + skyIn(reflect(look, n3)) * 0.012 * on.x * on.y;
      gl_FragColor = vec4(fogged(c, vAt, vDepth), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

// --- The glass --------------------------------------------------------------

/**
 * There is a hall behind it, though nothing is built there: each pixel follows its own line of
 * sight to the ceiling, the floor or the far wall, and paints what it finds.
 */
const GLASS = new ShaderMaterial({
  uniforms: cityUniforms(),
  vertexShader: /* glsl */ `
    attribute vec4 pane;
    varying vec4 vPane;
    varying vec3 vAt;
    varying vec3 vN;
    varying float vDepth;
    void main() {
      vPane = pane;
      vAt = (modelMatrix * vec4(position, 1.0)).xyz;
      vN = mat3(modelMatrix) * normal;
      vec4 view = viewMatrix * vec4(vAt, 1.0);
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec4 vPane;
    varying vec3 vAt;
    varying vec3 vN;
    varying float vDepth;
    ${CITY_LIGHT}
    const float DEEP = 6.5;
    void main() {
      vec3 n = normalize(vN);
      vec3 look = normalize(vAt - cameraPosition);
      vec3 across = vec3(n.z, 0.0, -n.x);
      vec3 d = vec3(dot(look, across), look.y, max(-dot(look, n), 0.02));
      vec2 size = vPane.zw;
      vec3 o = vec3(vPane.xy, 0.0);
      float side = (d.x > 0.0 ? size.x - o.x : -o.x) / (abs(d.x) < 1e-3 ? 1e-3 : d.x);
      float level = (d.y > 0.0 ? size.y - o.y : -o.y) / (abs(d.y) < 1e-3 ? 1e-3 : d.y);
      float back = DEEP / d.z;
      float t = min(abs(side), min(abs(level), back));
      vec3 hit = o + d * t;
      float soft = 0.02 + vDepth * 0.0012;
      float tube = 1.0 - smoothstep(0.09, 0.09 + soft * 2.0, abs(fract(hit.x / 2.6) - 0.5) * 2.6);
      vec3 seen;
      if (t == back) {
        // Timber battens, and one long lit shelf.
        float batten = mix(0.80, 0.55 + 0.45 * step(0.35, fract(hit.x / 0.32)), clamp(1.4 - vDepth * 0.02, 0.0, 1.0));
        seen = vec3(0.42, 0.235, 0.115) * batten * (0.55 + 0.75 * hit.y / size.y);
        float bay = floor(hit.x / 4.7);
        float shelf = step(abs(fract(hit.x / 4.7) - 0.5), 0.36) * smoothstep(0.0, soft, 0.42 - abs(hit.y - 1.9));
        seen = mix(seen, vec3(1.15, 0.92, 0.62) * (0.55 + 0.6 * hash(vec2(bay, size.x))), shelf * step(0.35, hash(vec2(bay + 3.0, size.y))));
      } else if (t == abs(level)) {
        seen = d.y > 0.0 ? mix(vec3(0.36, 0.31, 0.25), vec3(3.0, 2.6, 2.0), tube) : vec3(0.23, 0.20, 0.17) + vec3(0.42, 0.35, 0.26) * tube;
      } else {
        seen = vec3(0.34, 0.31, 0.27) * (0.6 + 0.5 * hit.y / size.y);
      }
      // A row of round columns half way in.
      float at = o.x + d.x / d.z * 3.0;
      float off = (fract(at / 5.2) - 0.5) * 5.2 / 0.26;
      float tall = o.y + d.y / d.z * 3.0;
      if (abs(off) < 1.0 && t > 3.0 / d.z && tall > 0.0 && tall < size.y) seen = vec3(0.60, 0.55, 0.47) * (0.35 + 0.65 * sqrt(1.0 - off * off));
      vec3 inside = seen * vec3(1.0, 0.90, 0.76) * windows * mix(0.34, 0.95, lamps);

      float graze = 1.0 - max(dot(-look, n), 0.0);
      float mirror = 0.07 + 0.08 * day + 0.6 * graze * graze * graze * graze * graze;
      vec3 r = reflect(look, n);
      vec3 c = inside * (1.0 - mirror) + mix(horizon * 0.25, skyIn(r), smoothstep(-0.05, 0.12, r.y)) * mirror;

      // Bars between the panes.
      float panes = floor(size.x / 1.55 + 0.5);
      float bar = (0.5 - abs(fract(vPane.x / size.x * panes) - 0.5)) * size.x / panes;
      float beam = min(abs(vPane.y - size.y * 0.70), min(vPane.y, size.y - vPane.y));
      float frame = 1.0 - smoothstep(0.035, 0.035 + soft, min(bar, beam));
      c = mix(c, vec3(0.030, 0.027, 0.025) * (fill + sun * sunLight * max(dot(n, sunDir), 0.0) + 0.12 * lamps), frame);
      gl_FragColor = vec4(fogged(c, vAt, vDepth), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

// --- The building ------------------------------------------------------------

const F = (n: number) => n.toFixed(2);
/** Lamps in the soffit wash down the front, those in the canopy light the terrace, and neither is a light. */
const STONEWORK = weather(new MeshLambertMaterial({ vertexColors: true }), {
  scale: 0.9, stain: 0.32,
  head: 'uniform float lamps; uniform float streetLights; uniform float day; uniform vec3 hue;',
  uniforms: { hue: atmosphere.side, lamps: atmosphere.lamps, streetLights: switches.streetLights, day: atmosphere.day },
  extra: /* glsl */ `
    // By day the letters on the roof are switched off, and painted.
    if (lit && at.y > ${F(HALL.top + 0.6)}) diffuseColor.rgb = mix(diffuseColor.rgb, hue, day);
    // What is under a roof does not see the sky.
    float under = facing.y > -0.5 ? smoothstep(4.0, 0.0, ${F(HALL.top)} - at.y) * step(at.y, ${F(HALL.top + 0.1)}) * step(${F(-HALL.front - 1)}, at.z) : 0.0;
    float below = step(at.y, 4.25) * smoothstep(${F(-HALL.front + 4)}, ${F(-HALL.front + 1)}, at.z);
    diffuseColor.rgb *= 1.0 - 0.45 * max(under, below);
    // Shuttering marks.
    diffuseColor.rgb *= 1.0 - 0.16 * step(0.5, side.x + side.z) * (1.0 - smoothstep(0.0, 0.05, abs(fract(at.y / 1.22) - 0.5) * 1.22));`,
  glow: /* glsl */ `
    totalEmissiveRadiance *= 1.0 - 0.96 * day; // switched off: dark letters are what reads against a white sky
    float wash = exp(-max(${F(HALL.top)} - at.y, 0.0) * 0.26) * step(at.y, ${F(HALL.top + 0.2)}) * smoothstep(${F(-HALL.front - 1.5)}, ${F(-HALL.front)}, at.z);
    wash *= 0.8 + 0.35 * cos((at.x - ${F(HALL.left + 1.1)}) * 6.2832 / 2.2);
    float pool = step(at.y, 4.28) * exp(-pow((at.z - ${F(-HALL.front + 1.2)}) / 3.4, 2.0)) * step(${F(HALL.left - 1)}, at.x) * step(at.x, ${F(HALL.right + 1)});
    totalEmissiveRadiance += diffuseColor.rgb * lamps * streetLights * (vec3(1.0, 0.76, 0.48) * (wash * 1.5 + pool * 1.6)
      + vec3(1.0, 0.56, 0.22) * 0.10 * (1.0 - 0.5 * facing.y));`,
});

const PANES = windows();
const SCREEN = new PlaneGeometry(...BOARD_SIZE).translate(BOARD.x + BOARD_SIZE[0] / 2, BOARD.y + BOARD_SIZE[1] / 2, BOARD.z);
const BUILDINGS: readonly BufferGeometry[] = PADS.map((_, pad) => building(pad));
const FLAPS = PADS.map((_, pad) => flaps(pad));

function point(pad: number, row: number): void {
  const open = row < 0 ? null : BOARDS[pad][row].open;
  const now = open ? row : -1;
  if (POINTED[pad].value === now) return;
  POINTED[pad].value = now;
  document.body.style.cursor = open ? 'pointer' : '';
  if (open && useGame.getState().phase === 'landed') useGame.getState().show(open.section, open.item);
}

/** Further than this between press and release was a look around, not a click. */
const DRAG = 5; // px
const rowOf = (e: ThreeEvent<MouseEvent>): number => Math.min(ROWS - 1, Math.floor((1 - (e.uv?.y ?? 1)) * ROWS));

/** A board starts to turn when somebody comes near enough to read it, and again the next time. */
const READABLE = 130; // m
let near = -1;

export function Terminals() {
  useFrame(() => {
    const { phase } = useGame.getState();
    let at = -1;
    for (let i = 0; i < PADS.length; i++) if (distanceTo(PADS[i], flight.pos.x, flight.pos.z) < READABLE) at = i;
    if (phase === 'boot') at = -1;
    if (at !== near) {
      near = at;
      if (at >= 0) SINCE[at].value = reducedMotion() ? DONE : 0;
    }
    for (let i = 0; i < SINCE.length; i++) {
      // Before anybody has come in there is nothing on the first one.
      if (phase === 'boot' && i === 0) SINCE[i].value = 0;
      else SINCE[i].value = Math.min(SINCE[i].value + frameClock.delta, DONE);
      // Nothing under the pointer stays under it while the aircraft moves, and no event says so.
      if (POINTED[i].value >= 0 && phase !== 'landed' && phase !== 'flying') point(i, -1);
    }
  });
  const events = useMemo(
    () => PADS.map((_, pad) => ({
      onPointerMove: (e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        point(pad, e.buttons ? -1 : rowOf(e));
      },
      onPointerOut: () => point(pad, -1),
      onClick: (e: ThreeEvent<MouseEvent>) => {
        const { open } = BOARDS[pad][rowOf(e)];
        if (e.delta > DRAG || !open) return;
        e.stopPropagation();
        playSwitch();
        useGame.getState().open(open.section, open.item);
      },
    })),
    [],
  );
  return PADS.map((p, pad) => (
    <group key={pad} position={[p.x, p.elevation - DECK, p.z]} rotation={[0, p.heading + Math.PI, 0]}>
      <mesh geometry={BUILDINGS[pad]} material={STONEWORK} />
      <mesh geometry={PANES} material={GLASS} />
      <mesh name={`board ${pad}`} geometry={SCREEN} material={FLAPS[pad]} {...events[pad]} />
    </group>
  ));
}
