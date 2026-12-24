import { Color, type Material } from 'three';
import { LAMP_COUNT, LAMP_RADIUS } from './terrainParts';
import { NOISE, noiseMap } from './noise';

/**
 * What stops generated geometry looking generated: wear. `weather` gives a built-in
 * material grain, stains and uneven gloss, worked out from the surface's own position so
 * nothing needs unwrapping, plus one trick: a vertex colour above 1 is a light source, and
 * the part above 1 is what it emits. That keeps lit windows and backlit keys in the same
 * draw call as the wall or panel they are set in.
 */
interface Wear {
  /** Grain cells per metre. */
  readonly scale: number;
  /** How far grain and stains move the colour, 0..1. */
  readonly stain: number;
  /** How far they move the roughness. Standard materials only. */
  readonly gloss?: number;
  /** More GLSL, after the colour is known. `at` and `facing` are in the object's space. */
  readonly extra?: string;
  /** GLSL adding to `totalEmissiveRadiance`. */
  readonly glow?: string;
}

export function weather<T extends Material>(material: T, { scale, stain, gloss = 0, extra = '', glow = '' }: Wear): T {
  const f = (n: number) => n.toFixed(3);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.noiseMap = noiseMap;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFacing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;\nvFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt;\nvarying vec3 vFacing;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 at = vAt;
        vec3 facing = normalize(vFacing);
        vec3 side = abs(facing);
        vec2 flat2 = side.x > side.y && side.x > side.z ? at.zy : side.y > side.z ? at.xz : at.xy;
        float grain = noise(flat2 * ${f(scale)}) * 0.55 + noise(flat2 * ${f(scale * 5.3)} + 9.0) * 0.45 - 0.5;
        float stains = noise(flat2 * vec2(${f(scale * 0.21)}, ${f(scale * 0.07)}) + 31.0) - 0.5;
        #ifdef USE_COLOR
          bool lit = vColor.g > 1.001;
          if (lit) diffuseColor.rgb = vec3(0.02);
        #endif
        diffuseColor.rgb *= 1.0 + ${f(stain)} * (grain + stains);
        ${extra}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + ${f(gloss)} * (grain + stains), 0.08, 1.0);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          if (lit) totalEmissiveRadiance += vColor.rgb - 1.0;
        #endif
        ${glow}`,
      );
  };
  // Three shares programs between materials that look alike, and cannot see into the above.
  const key = JSON.stringify([scale, stain, gloss, extra, glow]);
  material.customProgramCacheKey = () => key;
  return material;
}

/** A paint that emits. See `weather`. */
export function lit(value: string, strength = 1): () => Color {
  const c = new Color(value).multiplyScalar(strength).addScalar(1.002);
  return () => c;
}

/** Height of the compound's lamps, and where the floodlight in Lighting.tsx stands. */
const LAMP_HEIGHT = 3.3; // m

/**
 * The compound's lamps, falling on the ground. Eight real lights would be compiled into
 * every material in the scene; these cost only the pixels they fall on.
 */
export const LAMPLIGHT = /* glsl */ `
  uniform float lamps;
  vec3 lamplight(vec3 p, vec3 n, vec3 albedo, float wet) {
    vec3 eye = normalize(cameraPosition - p);
    float soft = 0.0;
    float shine = 0.0;
    for (int i = 0; i < ${LAMP_COUNT}; i++) {
      float a = float(i) * ${((Math.PI * 2) / LAMP_COUNT).toFixed(6)};
      vec3 to = vec3(sin(a) * ${LAMP_RADIUS.toFixed(1)}, ${LAMP_HEIGHT.toFixed(1)}, cos(a) * ${LAMP_RADIUS.toFixed(1)}) - p;
      float d2 = dot(to, to);
      to /= sqrt(d2);
      soft += max(dot(n, to), 0.0) / (d2 + 2.0);
      shine += pow(max(dot(n, normalize(to + eye)), 0.0), 70.0) / (sqrt(d2) + 4.0);
    }
    return vec3(1.0, 0.70, 0.40) * lamps * (albedo * soft * 26.0 + wet * shine * 3.0);
  }
`;
