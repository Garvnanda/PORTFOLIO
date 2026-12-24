import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, ShaderMaterial } from 'three';
import { PAD_CONDITIONS } from '../sim/conditions';
import { PAD } from '../sim/pad';
import { atmosphere } from './atmosphere';
import { hash } from './meshKit';
import { HOUSE_D, LAMP_COUNT, LAMP_RADIUS, layoutFor } from './terrainParts';

/**
 * Every light source you can see, as one draw call of additive sprites: the green
 * ring on the deck edge, the white lead-in up the approach, the compound's lamps,
 * and lit windows in the houses. They scale with the theme's `lamps`, so by day
 * they are nearly off and at pad 4 they are the only way to find the place.
 */
const PERIMETER = 16;
const LEAD_IN = 12;
const LEAD_SPACING = 26; // m
/** Lights of places further off. Nothing says night, or distance, like a town you are not going to. */
const TOWNS = 22;
const TOWN_LIGHTS = 90;

const VERTEX = /* glsl */ `
  uniform float lamps;
  uniform float fogNear;
  uniform float fogFar;
  attribute vec3 color;
  attribute float size;
  varying vec3 vColor;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    float depth = -view.z;
    // Lights carry further through haze than the ground they stand on.
    float seen = 1.0 - smoothstep(fogNear * 1.4, fogFar * 1.4, depth);
    vColor = color * lamps * seen;
    gl_Position = projectionMatrix * view;
    // projectionMatrix[1][1] folds the FOV in; the floor keeps far ones a point.
    // By day the glow goes and the lamp itself is left, or they read as pale discs.
    gl_PointSize = clamp(size * mix(0.3, 1.0, smoothstep(0.1, 0.5, lamps)) * projectionMatrix[1][1] * 500.0 / max(depth, 1.0), 1.7, 90.0);
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(max(1.0 - r, 0.0), 2.5);
    gl_FragColor = vec4(vColor * (glow + step(r, 0.22)), 1.0);
  }
`;
// Built here rather than as <shaderMaterial>: R3F copies each uniform it is handed, so
// a colour stays shared with `atmosphere` but a plain number freezes at its first value.
const MATERIAL = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  uniforms: { lamps: atmosphere.lamps, fogNear: atmosphere.fogNear, fogFar: atmosphere.fogFar },
});

function buildLights(pad: number): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const size: number[] = [];
  const add = (x: number, y: number, z: number, c: Color, s: number) => {
    position.push(x, y, z);
    color.push(c.r, c.g, c.b);
    size.push(s);
  };

  const green = new Color('#3dff9a');
  for (let i = 0; i < PERIMETER; i++) {
    const a = (i / PERIMETER) * Math.PI * 2;
    add(Math.sin(a) * PAD.deckRadius, PAD.elevation + 0.12, Math.cos(a) * PAD.deckRadius, green, 0.7);
  }
  const white = new Color('#fff4dc');
  for (let i = 0; i < LEAD_IN; i++) add(0, 0.8, -34 - i * LEAD_SPACING, white, 1.5);
  const warm = new Color('#ffc983');
  for (let i = 0; i < LAMP_COUNT; i++) {
    const a = (i / LAMP_COUNT) * Math.PI * 2;
    add(Math.sin(a) * LAMP_RADIUS, 3.4, Math.cos(a) * LAMP_RADIUS, warm, 2.4);
  }
  for (const b of layoutFor(pad).buildings) {
    if (b.kind !== 'house') continue;
    // On the ground-floor windows of `house` in Terrain.tsx, front and back.
    for (const [x, z] of [[-3, -1], [3, -1], [-3, 1], [3, 1]]) {
      const lx = x * b.scale;
      const lz = z * (HOUSE_D / 2 + 0.15) * b.scale;
      add(
        b.x + lx * Math.cos(b.rotY) + lz * Math.sin(b.rotY),
        1.6 * b.scale,
        b.z - lx * Math.sin(b.rotY) + lz * Math.cos(b.rotY),
        warm,
        1.3,
      );
    }
  }

  const sodium = new Color('#ff9d4a').multiplyScalar(0.8);
  const pale = new Color('#dfe8ff').multiplyScalar(0.6);
  for (let t = 0; t < TOWNS; t++) {
    const seed = pad * 77 + t * 13.7;
    const angle = hash(seed) * Math.PI * 2;
    const range = 900 + hash(seed + 1) * 4200;
    const [cx, cz] = [Math.sin(angle) * range, Math.cos(angle) * range];
    if (Math.abs(cx) < 420 && cz < 200) continue; // the approach lane stays dark
    const turn = hash(seed + 2) * Math.PI;
    const reach = 90 + hash(seed + 3) * 260;
    for (let i = 0; i < TOWN_LIGHTS; i++) {
      // Along streets, not scattered: one axis is free, the other snaps to a block.
      const u = (hash(seed + i * 1.7) + hash(seed + i * 2.9) - 1) * reach;
      const v = Math.round((hash(seed + i * 3.3) + hash(seed + i * 4.1) - 1) * 5) * (reach / 5) + hash(seed + i) * 7;
      const [a, b] = i % 2 ? [u, v] : [v, u];
      add(
        cx + a * Math.cos(turn) + b * Math.sin(turn),
        3 + hash(seed + i * 5.3) * 6,
        cz - a * Math.sin(turn) + b * Math.cos(turn),
        hash(seed + i * 6.1) > 0.25 ? sodium : pale,
        1.2 + hash(seed + i * 7.7) * 1.6,
      );
    }
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setAttribute('size', new Float32BufferAttribute(size, 1));
  return g;
}

// All four up front: R3F does not dispose a geometry passed as a prop, so building one per
// visit left one behind on the GPU every time.
const GEOMETRIES = PAD_CONDITIONS.map((_, pad) => buildLights(pad));

export function PadLights({ pad }: { pad: number }) {
  return (
    <points geometry={GEOMETRIES[pad]} frustumCulled={false} renderOrder={2} material={MATERIAL} />
  );
}
