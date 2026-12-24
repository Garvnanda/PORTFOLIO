import { ShaderMaterial } from 'three';
import { atmosphere } from './atmosphere';
import { NOISE, noiseMap } from './noise';
import { LAMPLIGHT } from './surface';

/**
 * Farmland at night, in one draw call and two triangles.
 *
 * Its real job is not looks. A flat colour gives the eye nothing to judge height
 * or speed against, which is most of what makes a hover hard; fields give the
 * scale from altitude, and the finer grain that only resolves up close is what
 * tells you the last ten metres are going by.
 */
const SIZE = 40000; // m

const VERTEX = /* glsl */ `
  varying vec2 vGround;
  varying float vDepth;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vGround = world.xz;
    vec4 view = viewMatrix * world;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 horizon;
  uniform vec3 sun;
  uniform vec3 sunDir;
  uniform float halo;
  uniform vec3 fieldA;
  uniform vec3 fieldB;
  uniform float fogNear;
  uniform float fogFar;
  varying vec2 vGround;
  varying float vDepth;

${NOISE}${LAMPLIGHT}  // A line of half-width w, faded rather than aliased once it is under a pixel.
  float line(float d, float w) {
    float px = fwidth(d);
    return (1.0 - smoothstep(w, w + px * 1.5, abs(d))) * min(1.0, w * 2.0 / px);
  }

  void main() {
    // Bent off-axis: fields drawn square to the approach look like a grid.
    vec2 p = mat2(0.94, 0.34, -0.34, 0.94) * vGround;
    p += 70.0 * vec2(noise(vGround * 0.004), noise(vGround * 0.004 + 19.0));
    // Ragged at close range, so no boundary is ever a ruled line.
    p += 3.0 * vec2(noise(vGround * 0.11), noise(vGround * 0.11 + 40.0));

    vec2 cell = vec2(210.0, 145.0);
    float row = floor(p.y / cell.y);
    p.x += hash(vec2(row, 3.0)) * cell.x;
    vec2 id = vec2(floor(p.x / cell.x), row);
    vec2 in01 = fract(p / cell);

    // Soil and grass: every scale from a hillside to a clod, each field its own mixture.
    float broad = noise(vGround * 0.011);
    float patchy = noise(vGround * 0.06 + 7.0);
    float fine = noise(vGround * 0.7);
    float wild = broad * 0.5 + patchy * 0.3 + fine * 0.2;
    vec3 col = mix(fieldA, fieldB, clamp(hash(id) * 0.5 + 0.15 + (wild - 0.5) * 1.7, 0.0, 1.0));
    col *= 0.45 + 1.1 * wild;

    vec2 dir = hash(id + 5.0) > 0.5 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
    float furrow = dot(p, dir) / 2.2;
    col *= 1.0 + 0.10 * fine * sin(furrow * 6.2831) * (1.0 - smoothstep(0.15, 0.5, fwidth(furrow)));

    // Hedges and ditches, broken up rather than drawn.
    vec2 edge = min(in01, 1.0 - in01) * cell;
    float hedge = max(line(edge.x, 0.5 + 1.4 * patchy), line(edge.y, 0.5 + 1.4 * patchy));
    col *= 1.0 - 0.5 * hedge * smoothstep(0.2, 0.5, noise(vGround * 0.05 + 3.0));

    float near = 1.0 - smoothstep(15.0, 140.0, vDepth);
    if (near > 0.0) col *= 1.0 + near * (0.9 * noise(vGround * 3.1) + 0.7 * noise(vGround * 11.0) - 0.8);

    // The compound: old tarmac, patched, with water standing in the low places.
    float r = length(vGround);
    float road = line(vGround.x - 14.0 * sin(vGround.y * 0.006), 3.0) * step(20.0, vGround.y);
    float paved = max(1.0 - smoothstep(22.2, 23.4, r + patchy), road);
    float wet = 0.0;
    if (paved > 0.0) {
      float grit = noise(vGround * 9.0) * 0.6 + noise(vGround * 31.0) * 0.4;
      vec3 tarmac = vec3(dot(fieldA + fieldB, vec3(0.3))) * vec3(0.95, 1.0, 1.08) * (0.55 + 0.6 * grit + 0.5 * patchy);
      wet = paved * (0.25 + 0.75 * smoothstep(0.5, 0.68, noise(vGround * 0.23 + 11.0)));
      tarmac *= 1.0 - 0.45 * wet;
      col = mix(col, tarmac, paved);
      // Standing water gives the sky back, more so the lower you look across it.
      vec3 eye = normalize(cameraPosition - vec3(vGround.x, 0.0, vGround.y));
      col += horizon * wet * wet * 0.55 * pow(1.0 - max(eye.y, 0.0), 4.0);
    }

    if (r < 75.0) {
      vec2 tilt = vec2(noise(vGround * 2.7), noise(vGround * 2.7 + 50.0)) - 0.5;
      vec3 n = normalize(vec3(tilt.x * 0.22, 1.0, tilt.y * 0.22));
      float out01 = 1.0 - smoothstep(45.0, 75.0, r);
      col += out01 * lamplight(vec3(vGround.x, 0.0, vGround.y), n, col * 2.0 + 0.012, wet);
    }

    vec2 away = normalize(vGround - cameraPosition.xz);
    vec3 fog = horizon + sun * halo * 0.30 * pow(max(dot(away, normalize(sunDir.xz)), 0.0), 6.0);
    col = mix(col, fog, smoothstep(fogNear, fogFar, vDepth));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

// Built here rather than as <shaderMaterial>: R3F copies each uniform it is handed, so
// a colour stays shared with `atmosphere` but a plain number freezes at its first value.
const MATERIAL = new ShaderMaterial({
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  uniforms: {
    noiseMap,
    lamps: atmosphere.lamps,
    sun: atmosphere.sun,
    sunDir: atmosphere.sunDir,
    halo: atmosphere.halo,
    horizon: atmosphere.horizon,
    fieldA: atmosphere.fieldA,
    fieldB: atmosphere.fieldB,
    fogNear: atmosphere.fogNear,
    fogFar: atmosphere.fogFar,
  },
});

export function Ground() {
  return (
    <mesh rotation-x={-Math.PI / 2} material={MATERIAL} renderOrder={1}>
      <planeGeometry args={[SIZE, SIZE]} />
    </mesh>
  );
}
