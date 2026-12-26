import {
  BufferAttribute, Color, DataTexture, FloatType, FrontSide, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, NearestFilter,
  RGBAFormat, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, type BufferGeometry, type Object3D, type Texture,
} from 'three';
import data from './aircraft.json';
import { atmosphere } from './atmosphere';
import { NOISE, noiseMap } from './noise';
import { switches } from './switches';

/**
 * The aircraft: "EC 135" by GRIP420, CC-BY-4.0, reworked by `scripts/build-aircraft.mjs` and
 * `build-livery.py`, wearing paint of our own, with one of its two pilots, in a suit of our own. See `content/credits.ts`.
 *
 * Aircraft space throughout: metres, skids at y = 0, mast on the y axis, nose toward -Z, +X
 * to the pilot's right.
 */
export type ControlKind = 'knob' | 'key' | 'toggle' | 'rotary' | 'vent';
type Triple = readonly [number, number, number];
export interface ControlShape {
  /** Piece number in the source model. */
  readonly id: number;
  readonly kind: ControlKind;
  /** Out of the panel it is set in. */
  readonly axis: Triple;
  /** What it turns about. */
  readonly pivot: Triple;
  readonly min: Triple;
  readonly max: Triple;
  /** m, square to the panel: across, up and out. Of a lever, its collar's. */
  readonly size: Triple;
}
export interface Pane {
  readonly id: number;
  readonly at: Triple;
  readonly normal: Triple;
  readonly w: number; // m
  readonly h: number;
}
/** The stick, collective or pedal of one of the crew. Turns about `pivot`. */
export interface Lever {
  readonly kind: 'cyclic' | 'collective' | 'pedals';
  readonly pivot: Triple;
  readonly min: Triple;
  readonly max: Triple;
}
export const LEVERS = data.levers as unknown as readonly Lever[];
export const SHAPES = data.controls as unknown as readonly ControlShape[];
export const PANES = data.screens as unknown as readonly Pane[];
export const ROTOR = data.rotor;
export const FAN = data.fan;

export const MODEL_URL = '/models/aircraft.glb';
export const PARTS = ['outer', 'back', 'inner', 'seats', 'controls', 'pilot'] as const;
export type Part = (typeof PARTS)[number];
/** Colour, mask and normals of each, in that order. */
export const TEXTURE_URLS = PARTS.flatMap((p) => ['c', 'm', 'n'].map((k) => `/models/aircraft/${p}_${k}.webp`));

/**
 * Where every control stands, one column each, read by the vertex shader. A hundred and
 * ninety-six moving parts, and still one draw call.
 *
 *   row 0  pivot xyz, angle turned (rad)
 *   row 1  axis turned about, distance pushed in (m)
 *   row 2  out of the panel, glow of being pointed at
 *   row 3  1 when on, flash of having just been pressed, 1 once it has been tried, what it is made as
 *   row 4  its middle xyz
 *   row 5  half its width, height and depth, square to the panel
 */
export const POSE_ROWS = 6;
/** Column 0 is what never moves, and the last is the metal that does not move: the collars of the levers. */
export const POSE_WIDTH = SHAPES.length + 2;
/** What a part is made as, which is how the shader lights it. */
export const MADE = { asPainted: 0, turned: 1, key: 2, lever: 3, plate: 4 } as const;
export const pose = new Float32Array(POSE_WIDTH * POSE_ROWS * 4);
export const poseMap = new DataTexture(pose, POSE_WIDTH, POSE_ROWS, RGBAFormat, FloatType);
poseMap.minFilter = poseMap.magFilter = NearestFilter;
poseMap.needsUpdate = true;

/** Shared with the lettering, which has to ride on the keys. */
export const POSE_GLSL = /* glsl */ `
  uniform sampler2D poseMap;
  attribute float _part;
  varying vec3 vState; // pointed at, on, just pressed
  varying vec4 vMade; // half its width, height and depth, and what it is made as
  varying vec3 vOwn; // m from its middle: to the right, up the panel and out of it
  varying vec3 vAxis;
  varying vec3 vMiddle;
  vec3 turned(vec3 v, vec3 axis, float angle) {
    float c = cos(angle);
    return v * c + cross(axis, v) * sin(angle) + axis * dot(axis, v) * (1.0 - c);
  }
  vec3 posed(vec3 p, inout vec3 n) {
    int i = int(_part + 0.5);
    vec4 a = texelFetch(poseMap, ivec2(i, 0), 0);
    vec4 b = texelFetch(poseMap, ivec2(i, 1), 0);
    vec4 c = texelFetch(poseMap, ivec2(i, 2), 0);
    vec4 d = texelFetch(poseMap, ivec2(i, 3), 0);
    vState = i == 0 ? vec3(0.0) : vec3(c.w, d.xy);
    vMade = vec4(texelFetch(poseMap, ivec2(i, 5), 0).xyz, d.w);
    vMiddle = texelFetch(poseMap, ivec2(i, 4), 0).xyz;
    vAxis = c.xyz;
    vec3 up = normalize(cross(c.xyz, vec3(1.0, 0.0, 0.0)) + vec3(0.0, 1e-6, 0.0));
    vOwn = vec3(p.x - vMiddle.x, dot(p - vMiddle, up), dot(p - vMiddle, c.xyz));
    vMiddle -= c.xyz * b.w;
    if (i == 0) return p;
    n = turned(n, b.xyz, a.w);
    return a.xyz + turned(p - a.xyz, b.xyz, a.w) - c.xyz * b.w;
  }
`;

/** How each lever is turned, about X and Z, with the glow of being pointed at in between. Written by `Levers.tsx`. */
export const leverTurn = { value: LEVERS.map(() => new Vector3()) };
const TILTED_GLSL = /* glsl */ `
  uniform vec3 leverAt[${LEVERS.length}];
  uniform vec3 leverTurn[${LEVERS.length}];
  vec3 tilted(vec3 v, vec3 t) {
    v = vec3(v.x, v.y * cos(t.x) - v.z * sin(t.x), v.y * sin(t.x) + v.z * cos(t.x));
    return vec3(v.x * cos(t.z) - v.y * sin(t.z), v.x * sin(t.z) + v.y * cos(t.z), v.z);
  }
`;
const LEVER_GLSL = /* glsl */ `
  attribute float _part;
  varying vec3 vState;
  ${TILTED_GLSL}
  vec3 posed(vec3 p, inout vec3 n) {
    int i = int(_part + 0.5) - 1;
    vec3 t = leverTurn[i];
    vState = vec3(t.y, 0.5, 0.0);
    n = tilted(n, t);
    return leverAt[i] + tilted(p - leverAt[i], t);
  }
`;

/** Where the pilot looks, rad: to the left, and up. Written by `Levers.tsx`. */
export const gaze = { value: new Vector2() };
/** The stick and the collective of the seat on the right, in `LEVERS`. */
const [STICK, COLLECTIVE] = (['cyclic', 'collective'] as const).map((kind) => LEVERS.findIndex((l) => l.kind === kind && l.pivot[0] > 0));
/** The pilot has no bones. Hands go where the levers go and take their arms along, and the head turns on the neck. */
const PILOT_GLSL = /* glsl */ `
  uniform vec2 gaze;
  ${TILTED_GLSL}
  vec3 held(vec3 p, vec3 hand, vec3 pivot, vec3 t) {
    return (pivot + tilted(p - pivot, t) - p) * (1.0 - smoothstep(0.09, 0.42, distance(p, hand)));
  }
  vec3 posed(vec3 p, inout vec3 n) {
    // The left half of the texture is the suit's jacket and the skin. The legs stay where they are.
    if (uv.x < 0.5) p += held(p, vec3(0.40, 1.70, -2.58), leverAt[${STICK}], leverTurn[${STICK}]) + held(p, vec3(0.10, 1.42, -2.25), leverAt[${COLLECTIVE}], leverTurn[${COLLECTIVE}]);
    float k = smoothstep(1.90, 2.00, p.y);
    vec2 g = gaze * k;
    vec3 neck = vec3(0.43, 1.94, -1.97);
    mat3 turn = mat3(cos(g.x), 0.0, -sin(g.x), 0.0, 1.0, 0.0, sin(g.x), 0.0, cos(g.x));
    n = turn * tilted(n, vec3(g.y, 0.0, 0.0));
    return neck + turn * tilted(p - neck, vec3(g.y, 0.0, 0.0));
  }
`;

/** What the lamp in the roof shines, and whether the screens are awake. */
export const cabinLight = { value: new Color(1, 0.84, 0.64) };
export const awake = { value: 0 };
export const CABIN_LIGHTS: Readonly<Record<string, Color>> = {
  AMBER: new Color(1, 0.84, 0.64), RED: new Color(1.6, 0.1, 0.05), BLUE: new Color(0.22, 0.5, 1.7), GREEN: new Color(0.2, 1.3, 0.55), WHITE: new Color(1, 1, 1),
};

type Moving = 'none' | 'controls' | 'levers' | 'pilot';
const MOVES: Readonly<Record<Moving, string>> = { none: '', controls: POSE_GLSL, levers: LEVER_GLSL, pilot: PILOT_GLSL };

/**
 * The cabin: lining, seats and controls, which between them are half the screen from the seat.
 *
 * Lit by hand rather than by Three. It is one term each for sky, sun and mirror, plus the
 * aircraft's own lamps, which no light in the scene could be: a flood in the roof, a strip
 * under the glareshield, and whatever the screens throw back. A third of the price of the
 * standard material, and the metal has something close by to glint with.
 */
const CABIN_VERTEX = (moving: Moving) => /* glsl */ `
  ${MOVES[moving]}
  varying vec3 vAt;
  varying vec3 vOut;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vec3 n = normal;
    vec3 p = ${moving === 'none' ? 'position' : 'posed(position, n)'};
    vAt = p;
    vOut = n;
    vUv = uv;
    vShade = color.r;
    vec4 world = modelMatrix * vec4(p, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
/**
 * What the knobs, keys and levers are made of. The model has one small picture for two hundred of
 * them, and in it they are all the same grey card. So they are made here, each from its own
 * measurements: knobs knurled at the side and spun on top, keys milled with a worn edge, levers
 * chromed, and the collars the levers come out of brushed from side to side. What is painted on them stays.
 */
const MACHINED = /* glsl */ `
    float steel = 0.0;
    if (vMade.w > 0.5) {
      vec3 axis = normalize(vAxis);
      vec3 right = vec3(1.0, 0.0, 0.0);
      vec3 above = normalize(cross(axis, right));
      vec3 flat_ = normalize(vOut);
      float front = smoothstep(0.55, 0.85, dot(flat_, axis));
      float ink = smoothstep(0.42, 0.62, min(paint.r, min(paint.g, paint.b)) / max(vShade, 0.3));
      if (vMade.w < 1.5) {
        vec3 from = vAt - vMiddle;
        vec3 away = from - axis * dot(from, axis);
        float r = length(away) / vMade.x;
        away = normalize(away + vec3(1e-6, 0.0, 0.0));
        grain = cross(axis, away);
        float ridge = atan(vOwn.y, vOwn.x) * 36.0;
        float seen = 1.0 - smoothstep(0.7, 2.4, fwidth(ridge));
        float edge = smoothstep(0.80, 0.94, r) * front;
        n = normalize(flat_ + grain * sin(ridge) * 0.7 * seen * (1.0 - front) + away * edge * 0.8);
        brushed = front * (1.0 - edge) * 0.92;
        steel = mix(0.30, 0.46, front) + edge * 0.30;
        rough = mix(0.42, 0.30, front);
      } else if (vMade.w < 2.5) {
        vec2 q = abs(vOwn.xy) - vMade.xy + 0.0014;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.0014;
        vec2 out_ = normalize(max(q, vec2(0.0)) + step(q.yx, q) * 1e-5) * sign(vOwn.xy);
        float edge = smoothstep(-0.0013, -0.0002, d) * front;
        // Dished a little, for the finger.
        vec2 dish = vOwn.xy / vMade.xy * -0.16 * front;
        n = normalize(flat_ + (right * out_.x + above * out_.y) * edge * 0.9 + right * dish.x + above * dish.y);
        grain = right;
        brushed = front * (1.0 - edge) * 0.35;
        steel = mix(0.15, 0.082, front) + edge * 0.44;
        steel *= 1.0 - 0.9 * smoothstep(0.0, 0.0006, d);
        rough = mix(0.46, 0.30, edge);
      } else if (vMade.w < 3.5) {
        n = flat_;
        steel = 0.72;
        rough = 0.20;
      } else {
        n = flat_;
        grain = right;
        float line = vAt.y * 1400.0;
        float seen = 1.0 - smoothstep(0.5, 1.6, fwidth(line));
        steel = 0.150 * (1.0 + (noise(vec2(vAt.x * 7.0, line)) - 0.5) * 0.7 * seen + wear * 0.25);
        brushed = 0.55 * front;
        rough = 0.44;
      }
      if (ink > 0.5) { steel = 0.0; brushed = 0.0; }
    }
`;

/** `lights`: whether it lights up under a hand. */
const CABIN_FRAGMENT = (lights: boolean, moving: Moving) => /* glsl */ `
  uniform mat4 modelMatrix;
  uniform sampler2D map;
  uniform sampler2D mask;
  uniform sampler2D bumps;
  uniform float flood;
  uniform vec3 cabinLight;
  uniform float awake;
  uniform float lamps;
  uniform vec3 horizon;
  uniform vec3 zenith;
  uniform vec3 sun;
  uniform vec3 sunDir;
  uniform float sunLight;
  uniform float halo;
  uniform vec3 fill;
  varying vec3 vAt;
  varying vec3 vOut;
  varying vec3 vWorld;
  varying vec2 vUv;
  varying float vShade;
  ${lights ? 'varying vec3 vState;' : ''}
  ${moving === 'controls' ? 'varying vec4 vMade; varying vec3 vOwn; varying vec3 vAxis; varying vec3 vMiddle;' : ''}
  ${NOISE}

  /** Which way the tool went over it, and how much that shows: turned and brushed metal shines in streaks across it. */
  vec3 grain = vec3(0.0);
  float brushed = 0.0;

  vec3 bent(vec3 n) {
    vec3 a = dFdx(vAt);
    vec3 b = dFdy(vAt);
    vec2 s = dFdx(vUv);
    vec2 t = dFdy(vUv);
    vec3 p = cross(b, n);
    vec3 q = cross(n, a);
    vec3 u = p * s.x + q * t.x;
    vec3 v = p * s.y + q * t.y;
    float k = inversesqrt(max(max(dot(u, u), dot(v, v)), 1e-20));
    vec3 m = texture2D(bumps, vUv).xyz * 2.0 - 1.0;
    return normalize(u * m.x * k + v * m.y * k + n * m.z);
  }

  vec3 lamp(vec3 to, vec3 n, vec3 eye, vec3 albedo, vec3 f0, float rough, float size) {
    float d2 = dot(to, to);
    to *= inversesqrt(d2);
    float tight = mix(160.0, 6.0, rough);
    vec3 between = normalize(to + eye);
    float half1 = max(dot(n, between), 0.0);
    if (brushed > 0.0) {
      float along = dot(grain, between);
      half1 = mix(half1, sqrt(max(1.0 - along * along, 0.0)) * smoothstep(0.0, 0.4, dot(n, to)), brushed);
    }
    // A glint, in a wide soft sheen: brushed metal has both, and without the sheen it is black.
    float shine = pow(half1, tight) * (tight + 8.0) * 0.014 + half1 * half1 * half1 * 0.5;
    // Wrapped round the edge: these are strips and globes, not points.
    float facing = max(dot(n, to) * 0.75 + 0.25, 0.0);
    return (albedo + f0 * shine) * facing * facing / (d2 + size);
  }

  void main() {
    vec3 paint = texture2D(map, vUv).rgb * vShade;
    vec4 kind = texture2D(mask, vUv);
    float wear = noise(vAt.zy * 9.0 + vAt.x * 7.0) - 0.5;
    float rough = clamp(kind.g + wear * 0.2, 0.16, 1.0);
    float metal = kind.b;
    vec3 n = bent(normalize(vOut));
${moving === 'controls' ? MACHINED : ''}
    vec3 up = mat3(modelMatrix) * n;
    vec3 look = normalize(vWorld - cameraPosition);
    vec3 eye = -(look * mat3(modelMatrix)); // back into aircraft space
    float shade = vShade * vShade;

    // The source paints its panels almost black, which leaves light nothing to land on.
    vec3 albedo = (paint * 1.25 + 0.045 * vShade) * (1.0 - metal);
    vec3 f0 = mix(vec3(0.045), paint * 1.2 + vec3(0.085, 0.092, 0.104), metal);
${moving === 'controls' ? '    if (steel > 0.0) { albedo = vec3(0.05, 0.052, 0.056) * vShade; f0 = vec3(0.97, 0.99, 1.03) * steel; metal = 1.0; }' : ''}

    // Through the glass: the sky, the last of the sun, and the city from underneath.
    vec3 c = albedo * shade * (fill * (0.42 + 0.40 * up.y) + sun * sunLight * 0.3 * max(dot(up, sunDir), 0.0)
      + vec3(1.0, 0.56, 0.22) * lamps * 0.05 * (0.5 - 0.5 * up.y));
    vec3 r = reflect(look, up);
    float blur = 0.04 + rough * 0.6;
    float s = max(dot(r, sunDir), 0.0);
    vec3 seen = mix(horizon, zenith, smoothstep(0.0, 0.5 + blur, r.y)) + sun * halo * (0.35 * s * s * s * s + 1.5 * (1.0 - rough) * pow(s, 40.0));
    // Lit streets, all the way to the horizon, are what the lower half of a mirror sees.
    seen = mix(horizon * 0.10 + vec3(1.0, 0.62, 0.30) * lamps * 0.10, seen, smoothstep(-blur, blur, r.y));
    float graze = 1.0 - max(dot(up, -look), 0.0);
    c += seen * shade * (f0 * (1.0 + 0.8 * metal) + (1.0 - rough) * 0.6 * graze * graze * graze * graze * graze);

    // The lamps on board.
    c += lamp(vec3(0.0, 2.52, -1.70) - vAt, n, eye, albedo, f0, rough, 0.10) * vShade * cabinLight * flood * 2.4;
    float face = smoothstep(-2.77, -2.80, vAt.z) * smoothstep(2.065, 2.05, vAt.y) * smoothstep(0.36, 0.33, abs(vAt.x));
    if (face > 0.0) {
      vec3 strip = vec3(0.0, 2.10 - vAt.y, -2.70 - vAt.z);
      c += face * lamp(strip, n, eye, albedo, f0, max(rough, 0.45), 0.07) * vShade * (cabinLight * flood * 0.42 + vec3(0.06));
    }
    // A lamp on a stalk over the pedestal, for the two hundred things on it.
    float desk = smoothstep(1.74, 1.70, vAt.y) * smoothstep(1.40, 1.50, vAt.y) * smoothstep(0.34, 0.24, abs(vAt.x)) * smoothstep(-1.9, -2.1, vAt.z);
    if (desk > 0.0) c += desk * lamp(vec3(0.0, 1.98, -2.36) - vAt, n, eye, albedo, f0, max(rough, 0.4), 0.10) * vShade * (cabinLight * flood * 0.75 + vec3(0.08));
    vec3 panel = vec3(clamp(vAt.x, -0.3, 0.3), 1.93, -2.80) - vAt;
    if (vAt.z > -2.79) c += lamp(panel, n, eye, albedo, f0, rough, 0.06) * shade * vec3(0.40, 0.72, 0.80) * awake * 0.09;
    ${!lights ? '' : `// What the hand is over lights up; what it has just pressed flashes; what is on stays lit.
    vec3 raw = paint / max(vShade, 0.3);
    float ink = smoothstep(0.30, 0.55, min(raw.r, min(raw.g, raw.b)));
    vec3 mint = vec3(0.30, 0.95, 0.75);
    c += vec3(0.62, 0.86, 0.80) * ink * 0.16 * awake;
    c += mint * (vState.x * (0.07 + 0.8 * graze * graze) + vState.z * (0.55 + 0.6 * graze));
    c += mint * max(vState.y - 0.5, 0.0) * 0.10 * awake;`}
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;
const cabin = (moving: Moving = 'none') =>
  new ShaderMaterial({
    vertexColors: true,
    uniforms: {
      noiseMap, poseMap: { value: poseMap }, map: { value: null }, mask: { value: null }, bumps: { value: null },
      flood: switches.flood, cabinLight, awake, lamps: atmosphere.lamps, gaze, leverTurn, leverAt: { value: LEVERS.map((l) => new Vector3(...l.pivot)) },
      horizon: atmosphere.horizon, zenith: atmosphere.zenith, sun: atmosphere.sun, sunDir: atmosphere.sunDir, sunLight: atmosphere.sunLight,
      halo: atmosphere.halo, fill: atmosphere.fill,
    },
    vertexShader: CABIN_VERTEX(moving),
    fragmentShader: CABIN_FRAGMENT(moving === 'controls' || moving === 'levers', moving),
  });

/** The upper half of the skin, by the knob in the cockpit. */
export const lacquer = { value: new Color(0.34, 0.36, 0.385) };
export const PAINTS: Readonly<Record<string, Color>> = {
  GUNMETAL: new Color(0.34, 0.36, 0.385), SILVER: new Color(0.60, 0.64, 0.68), COPPER: new Color(0.46, 0.21, 0.12), MIDNIGHT: new Color(0.06, 0.13, 0.34), OXIDE: new Color(0.42, 0.055, 0.035), FOREST: new Color(0.06, 0.20, 0.13), SAND: new Color(0.62, 0.50, 0.33),
};

/**
 * Gunmetal over near-black with a copper line between them, every part of it metal: what
 * colour it is comes from the sky it reflects. Drawn from position, so the line runs true
 * from nose to fin across three separate pieces of skin.
 */
const LIVERY = /* glsl */ `
  uniform vec3 upper;
  vec3 livery(vec3 p, out float gloss) {
    // Rises along the cabin, runs up the tail boom and sweeps over the fin.
    float line = 1.30 + 0.055 * (p.z + 3.8) + 0.95 * smoothstep(1.2, 6.6, p.z) + 1.1 * smoothstep(5.9, 7.9, p.z);
    float above = p.y - line;
    float aa = fwidth(above) + 0.001;
    float band = smoothstep(0.0, aa, above) * (1.0 - smoothstep(0.085, 0.085 + aa, above));
    float hair = smoothstep(0.125, 0.125 + aa, above) * (1.0 - smoothstep(0.142, 0.142 + aa, above));
    vec3 c = mix(vec3(0.055, 0.060, 0.068), upper, smoothstep(0.0, aa, above));
    gloss = mix(0.38, 0.27, step(0.0, above));
    c = mix(c, vec3(0.72, 0.27, 0.09), max(band, hair));
    // Flake in the lacquer, for as long as it is bigger than a pixel.
    float flake = hash(floor(p.zy * 420.0) + floor(p.x * 420.0));
    c *= 1.0 + 0.22 * (flake - 0.5) * (1.0 - smoothstep(0.001, 0.006, aa));
    return c;
  }
`;

/** The skin. Seen from outside, where it is a small part of the frame, so Three can light it. */
function skin(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.noiseMap = noiseMap;
    shader.uniforms.upper = lacquer;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;')
      .replace('#include <begin_vertex>', 'vec3 transformed = position;\nvAt = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt;\n${NOISE}\n${LIVERY}`)
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float worn = noise(vAt.zy * 2.3 + vAt.x) * 0.6 + noise(vAt.zy * 9.0 + vAt.x * 7.0) * 0.4 - 0.5;
        roughnessFactor = clamp(roughnessFactor + worn * 0.16, 0.12, 1.0);
        float coat = texelRoughness.r;
        float gloss;
        vec3 lacquer = livery(vAt, gloss) * diffuseColor.rgb;
        // Soot behind the exhausts, and road dirt along the belly.
        float soot = smoothstep(0.6, 2.6, vAt.z) * smoothstep(2.35, 3.1, vAt.y) * (1.0 - smoothstep(4.0, 7.0, vAt.z));
        lacquer *= 1.0 - 0.55 * soot * (0.7 + worn);
        diffuseColor.rgb = mix(diffuseColor.rgb, lacquer, coat);
        metalnessFactor = mix(metalnessFactor, 0.92, coat);
        roughnessFactor = mix(roughnessFactor, gloss + worn * 0.10 + soot * 0.3, coat);`,
      );
  };
  // Three shares programs between materials that look alike, and cannot see into the above.
  material.customProgramCacheKey = () => 'skin';
  return material;
}

export const MATERIALS = { outer: skin(), back: skin(), inner: cabin(), seats: cabin(), controls: cabin('controls'), pilot: cabin('pilot') } satisfies Record<Part, unknown>;
/** Out of the seats' mesh, and so out of their textures. */
export const LEVER_MATERIAL = cabin('levers');

/** Hands each material its three textures. Runs once, before anything is compiled. */
export function dress(textures: readonly Texture[]): void {
  textures.forEach((t, i) => {
    t.flipY = false; // glTF's idea of which way up a texture is
    t.anisotropy = 4;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    if (i % 3 === 0) t.colorSpace = SRGBColorSpace;
    t.needsUpdate = true;
  });
  PARTS.forEach((part, i) => {
    const m = MATERIALS[part];
    const [color, mask, bumps] = textures.slice(i * 3, i * 3 + 3);
    if (m instanceof ShaderMaterial) {
      for (const { uniforms } of part === 'seats' ? [m, LEVER_MATERIAL] : [m]) {
        uniforms.map.value = color;
        uniforms.mask.value = mask;
        uniforms.bumps.value = bumps;
      }
    } else {
      m.map = color;
      m.metalnessMap = m.roughnessMap = mask;
      m.normalMap = bumps;
    }
    m.side = FrontSide;
  });
}

export type Geometries = Record<Part | 'levers' | 'glass' | 'rotor' | 'fan', BufferGeometry>;

/** Out of the file and into aircraft space, for shaders that ask where on the aircraft they are. */
export function unpack(root: Object3D): Geometries {
  const found: Partial<Geometries> = {};
  const p = new Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = (o.geometry as BufferGeometry).clone();
    const packed = g.getAttribute('position');
    const metres = new Float32Array(packed.count * 3);
    for (let i = 0; i < packed.count; i++) p.fromBufferAttribute(packed, i).applyMatrix4(o.matrixWorld).toArray(metres, i * 3);
    g.setAttribute('position', new BufferAttribute(metres, 3));
    found[o.name as keyof Geometries] = g;
  });
  return found as Geometries;
}
