import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute, CanvasTexture, CustomBlending, ExtrudeGeometry, LinearMipmapLinearFilter, MeshLambertMaterial, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry,
  ShaderMaterial, ShapeGeometry,
  type BufferGeometry, type Shape,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { reducedMotion } from '../device';
import { WATER_LEVEL } from '../sim/site';
import { ENTRIES } from '../store/library';
import { useGame } from '../store/useGame';
import { AVENUE_HALF, bridgeRise, QUAY, SIGN } from './city';
import { frameClock } from './frameClock';
import { CITY_LIGHT, cityUniforms, RIPPLE } from './glsl';
import { MeshBuilder } from './meshKit';
import { STREET_GLOW, weather } from './surface';
import { switches } from './switches';
import { FONT } from './terminalPlan';

/**
 * Whose city this is, in lit letters across the first bridge, the way towns used to say who
 * they were to whoever came up the river. It is the first thing anybody sees: the start screen
 * is this, and a strip of signs under it.
 *
 * Its own space is as seen by whoever reads it: +X to their right, +Z towards them, the
 * middle of the river at the origin and the streets at nought.
 */

// --- The letters ------------------------------------------------------------

const TEXT = ENTRIES.about[0].name.toUpperCase();
/** Of an em, over what the font puts between two letters: they are read from far away. */
const SPACED = 0.07;
const CAPITAL = 0.72; // of an em
const DEEP = 1.1; // m

/** Each letter's outline, one em high, and how far along it stands. */
const { data } = FONT;
const LETTERS: { readonly shapes: readonly Shape[]; readonly x: number }[] = [];
let pen = 0;
for (const sign of TEXT) {
  const glyph = data.glyphs[sign] ?? data.glyphs['?'];
  if (sign !== ' ') LETTERS.push({ shapes: FONT.generateShapes(sign, 1), x: pen });
  pen += glyph.ha / data.resolution + SPACED;
}
const EMS = pen - SPACED;
/** As tall as they are meant to be, or as long as there is room for. */
const EM = Math.min(SIGN.tall / CAPITAL, (SIGN.half * 2) / EMS); // m
const LONG = EMS * EM; // m
const TALL = CAPITAL * EM; // m
const EDGE = 2.5; // m of nothing round the picture of them
const SHEET = { w: LONG + EDGE * 2, h: TALL + EDGE * 2 } as const; // m

/** Them from in front. Red: where there is letter. Green: the same out of focus, which is how far in from its edge. */
function picture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  const k = canvas.width / SHEET.w;
  canvas.height = Math.ceil(SHEET.h * k);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'lighter';
  const outline = new Path2D();
  for (const { shapes, x } of LETTERS) {
    for (const shape of shapes) {
      for (const line of [shape.getPoints(8), ...shape.getPointsHoles(8)]) {
        line.forEach((p, i) => outline[i ? 'lineTo' : 'moveTo']((EDGE + (x + p.x) * EM) * k, canvas.height - (EDGE + p.y * EM) * k));
        outline.closePath();
      }
    }
  }
  ctx.fillStyle = '#f00';
  ctx.fill(outline, 'evenodd');
  ctx.filter = `blur(${(TALL * 0.045 * k).toFixed(1)}px)`;
  ctx.fillStyle = '#0f0';
  ctx.fill(outline, 'evenodd');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 8;
  return texture;
}

/** The lit fronts, each letter knowing where in the row it is. */
function fronts(): BufferGeometry {
  return mergeGeometries(
    LETTERS.map(({ shapes, x }) => {
      const g = new ShapeGeometry([...shapes], 8);
      g.computeBoundingBox();
      const turn = (x + g.boundingBox!.max.x / 2) / EMS;
      const at = g.getAttribute('position');
      const uv = new Float32Array(at.count * 2);
      const own = new Float32Array(at.count).fill(turn);
      for (let i = 0; i < at.count; i++) {
        const [px, py] = [(x + at.getX(i)) * EM, at.getY(i) * EM];
        uv.set([(px + EDGE) / SHEET.w, (py + EDGE) / SHEET.h], i * 2);
        at.setXYZ(i, px - LONG / 2, SIGN.foot + py, DEEP + 0.12);
      }
      g.setAttribute('uv', new BufferAttribute(uv, 2));
      g.setAttribute('turn', new BufferAttribute(own, 1));
      return g;
    }),
  );
}

// --- What holds them up -----------------------------------------------------

const STEEL = '#30363a';
const TIN = '#1d2022';

function frame(): BufferGeometry {
  const b = new MeshBuilder();
  for (const { shapes, x } of LETTERS) {
    b.within([x * EM - LONG / 2, SIGN.foot, 0], [0, 0, 0], () => b.add(new ExtrudeGeometry([...shapes], { depth: DEEP / EM, bevelEnabled: false, curveSegments: 6 }), TIN), EM);
  }
  // A lattice girder along the foot of them, on legs off the edge of the bridge.
  const end = LONG / 2 + 1.6;
  const [top, bottom] = [SIGN.foot - 0.3, SIGN.foot - 1.9];
  const bays = Math.round((end * 2) / 2.4);
  const at = (i: number) => -end + (i / bays) * end * 2;
  for (const z of [-0.7, 0.7]) {
    b.box([end * 2, 0.22, 0.22], [0, top, z], STEEL);
    b.box([end * 2, 0.22, 0.22], [0, bottom, z], STEEL);
    for (let i = 0; i < bays; i++) b.tube([at(i), i % 2 ? top : bottom, z], [at(i + 1), i % 2 ? bottom : top, z], 0.075, STEEL, 4);
  }
  for (let i = 0; i <= bays; i += 4) {
    const deck = bridgeRise(at(i));
    for (const z of [-0.7, 0.7]) b.tube([at(i), deck - 1.6, -0.7], [at(i), bottom, z], 0.14, STEEL, 4);
  }
  // Rails behind the letters, uprights, and stays back to the pavement.
  for (const up of [0.24, 0.76]) b.box([LONG + 1, 0.2, 0.2], [0, SIGN.foot + TALL * up, -0.2], STEEL);
  for (let i = 1; i < bays; i += 2) {
    const x = at(i);
    b.tube([x, top, -0.4], [x, SIGN.foot + TALL * 0.9, -0.4], 0.1, STEEL, 4);
    if (i % 4 === 1) b.tube([x, SIGN.foot + TALL * 0.8, -0.4], [x, bridgeRise(x) + 0.1, -2.6], 0.08, STEEL, 4);
  }
  return b.build();
}

// --- The light --------------------------------------------------------------

/** s since somebody threw the switch. They come on one after the other. */
const since = { value: 0 };
const DONE = 60; // s
const LIGHT = /* glsl */ `
  uniform float since;
  const vec3 LAMP = vec3(1.0, 0.80, 0.52);
  /** @param turn 0 to 1, along the row */
  float litAt(float turn) {
    float t = since - 0.35 - turn * 1.5;
    return smoothstep(0.0, 0.16, t) * (1.0 + 0.7 * exp(-max(t, 0.0) * 5.0)) * mix(0.35, 1.0, lamps) * (1.0 - 0.88 * day);
  }
`;
const uniforms = { ...cityUniforms(), letters: { value: picture() }, since, swell: switches.swell };

const FACE = new ShaderMaterial({
  uniforms,
  // From across the river the depth buffer cannot tell it from the tin it is set in.
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -12,
  vertexShader: /* glsl */ `
    attribute float turn;
    varying vec2 vUv;
    varying vec3 vAt;
    varying float vTurn;
    varying float vDepth;
    void main() {
      vUv = uv;
      vTurn = turn;
      vAt = (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 view = viewMatrix * vec4(vAt, 1.0);
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D letters;
    varying vec2 vUv;
    varying vec3 vAt;
    varying float vTurn;
    varying float vDepth;
    ${CITY_LIGHT}
    ${LIGHT}
    void main() {
      // Brightest over the lamps, which run down the middle of every stroke, and a lip of tin round it.
      float deep = smoothstep(0.50, 0.98, texture2D(letters, vUv).g);
      vec3 n = vec3(0.0, 0.0, -1.0);
      float worn = 0.92 + 0.16 * noise(vAt.xy * 0.7) - 0.10 * noise(vAt.xy * vec2(2.3, 0.35) + 5.0);
      vec3 paint = mix(vec3(0.05), vec3(0.62, 0.60, 0.55), smoothstep(0.04, 0.12, deep)) * worn;
      vec3 c = paint * (fill + sun * sunLight * max(dot(n, sunDir), 0.0) + beams(vAt, n));
      c += mix(vec3(0.50, 0.20, 0.05), LAMP * 1.02, deep) * smoothstep(0.02, 0.14, deep) * worn * litAt(vTurn);
      gl_FragColor = vec4(fogged(c, vAt, vDepth), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

/**
 * Them again in the river, and the bridge they stand on. Lies on the water, so that the river
 * everywhere else pays nothing: each point sends its line of sight back up, off the same
 * ripples, to the sign.
 */
const MIRROR = new ShaderMaterial({
  uniforms,
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  vertexShader: /* glsl */ `
    varying vec3 vAt;
    varying float vDepth;
    void main() {
      vAt = (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 view = viewMatrix * vec4(vAt, 1.0);
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D letters;
    varying vec3 vAt;
    varying float vDepth;
    ${CITY_LIGHT}
    ${LIGHT}
    ${RIPPLE}
    void main() {
      vec3 look = normalize(vAt - cameraPosition);
      vec3 n = ripple(vAt.xz, vDepth);
      vec3 r = reflect(look, n);
      float t = (${(SIGN.z - DEEP).toFixed(2)} - vAt.z) / max(r.z, 0.02);
      vec3 hit = vAt + vec3(r.x, abs(r.y), r.z) * t;
      vec2 at = vec2(${(LONG / 2 + EDGE).toFixed(2)} - hit.x, hit.y - ${(SIGN.foot - EDGE).toFixed(2)}) / vec2(${SHEET.w.toFixed(2)}, ${SHEET.h.toFixed(2)});
      vec2 in2 = step(0.0, at) * step(at, vec2(1.0));
      float ink = textureLod(letters, at, 2.0 + t * 0.012).r * in2.x * in2.y;
      float graze = 1.0 - max(dot(-look, n), 0.0);
      float fresnel = 0.03 + 0.97 * graze * graze * graze * graze * graze;
      float clear = 1.0 - smoothstep(fogNear, fogFar, vDepth + t);
      float rise = 6.5 * pow(cos(clamp(hit.x / ${(QUAY - AVENUE_HALF).toFixed(1)}, -1.0, 1.0) * 1.5708), 2.0);
      float soft = 0.4 + t * 0.006;
      float deck = smoothstep(rise - 1.9 - soft, rise - 1.9 + soft, hit.y) * (1.0 - smoothstep(rise + 1.0 - soft, rise + 1.0 + soft, hit.y));
      float girder = 0.6 * smoothstep(${(SIGN.foot - 2).toFixed(1)} - soft, ${(SIGN.foot - 2).toFixed(1)} + soft, hit.y) * (1.0 - smoothstep(${(SIGN.foot - 0.2).toFixed(1)} - soft, ${(SIGN.foot - 0.2).toFixed(1)} + soft, hit.y)) * in2.x;
      vec3 c = LAMP * ink * fresnel * litAt(at.x) * clear + horizon * 0.03 * deck * clear;
      gl_FragColor = vec4(c, max(max(deck, girder), ink * 0.6) * 0.85 * clear);
      #include <colorspace_fragment>
    }
  `,
});

const FRONTS = fronts();
const FRAME = frame();
const TINWORK = weather(new MeshLambertMaterial({ vertexColors: true }), { scale: 1.2, stain: 0.5, ...STREET_GLOW });
const WATER = new PlaneGeometry(SIGN.half * 2 + 36, SIGN.reach).rotateX(-Math.PI / 2).translate(0, WATER_LEVEL + 0.12, SIGN.reach / 2);

export function NameSign() {
  useFrame(() => {
    if (!useGame.getState().ready.displays) since.value = 0;
    else since.value = reducedMotion() ? DONE : Math.min(since.value + frameClock.delta, DONE);
  });
  return (
    <group position={[0, 0, SIGN.z]} rotation={[0, Math.PI, 0]}>
      <mesh name="name" geometry={FRONTS} material={FACE} />
      <mesh geometry={FRAME} material={TINWORK} />
      <mesh geometry={WATER} material={MIRROR} renderOrder={2} />
    </group>
  );
}
