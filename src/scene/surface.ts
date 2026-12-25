import { Color, type Material } from 'three';
import { atmosphere } from './atmosphere';
import { LAMP_COUNT, LAMP_RADIUS } from './city';
import { NOISE, noiseMap } from './noise';
import { switches } from './switches';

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
  /** Declarations the two above need, and the uniforms they name. */
  readonly head?: string;
  /** `at` and `facing` are in the world instead. For what stands still. */
  readonly world?: boolean;
  readonly uniforms?: Record<string, { value: unknown }>;
}

export function weather<T extends Material>(material: T, { scale, stain, gloss = 0, extra = '', glow = '', head = '', world = false, uniforms }: Wear): T {
  const f = (n: number) => n.toFixed(3);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { noiseMap });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt;\nvarying vec3 vFacing;')
      .replace('#include <begin_vertex>', world ? '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;\nvFacing = mat3(modelMatrix) * normal;' : '#include <begin_vertex>\nvAt = position;\nvFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt;\nvarying vec3 vFacing;\n${NOISE}\n${head}`)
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
  const key = JSON.stringify([scale, stain, gloss, extra, glow, head, world]);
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

/** Sodium light coming up off the streets, for what stands beside them. */
export const STREET_GLOW: Pick<Wear, 'head' | 'uniforms' | 'glow'> = {
  head: 'uniform float lamps; uniform float streetLights;',
  uniforms: { lamps: atmosphere.lamps, streetLights: switches.streetLights },
  glow: /* glsl */ `totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.56, 0.22) * lamps * streetLights
    * (0.55 - 0.3 * facing.y) * exp(-max(at.y, 0.0) / 9.0) * 0.5;`,
};

/**
 * The compound's lamps, falling on the ground. Eight real lights would be compiled into
 * every material in the scene; these cost only the pixels they fall on. They stand in a ring,
 * so it folds up like a paper snowflake: every pixel is in the one slice between two lamps,
 * and nothing has to work out an angle.
 */
if (LAMP_COUNT !== 8) throw new Error('LAMPLIGHT folds a ring of eight');
export const LAMPLIGHT = /* glsl */ `
  uniform float lamps;
  const vec3 LAMP_A = vec3(0.0, ${LAMP_HEIGHT.toFixed(1)}, ${LAMP_RADIUS.toFixed(1)});
  const vec3 LAMP_B = vec3(${(LAMP_RADIUS * Math.SQRT1_2).toFixed(3)}, ${LAMP_HEIGHT.toFixed(1)}, ${(LAMP_RADIUS * Math.SQRT1_2).toFixed(3)});
  /** Mirrors v by whatever takes the point \`by\` into the first eighth of the ring. */
  vec3 fold(vec3 v, vec2 by) {
    v.xz *= vec2(by.x < 0.0 ? -1.0 : 1.0, by.y < 0.0 ? -1.0 : 1.0);
    return abs(by.x) > abs(by.y) ? v.zyx : v;
  }
  float falling(vec3 to, vec3 n) {
    float d2 = dot(to, to);
    return max(dot(n, to), 0.0) * inversesqrt(d2) / (d2 + 2.0);
  }
  /** p from the middle of the ring, look the way it is being looked at. */
  vec3 lamplight(vec3 p, vec3 look, vec3 n, vec3 albedo, float wet) {
    vec3 q = fold(p, p.xz);
    vec3 m = fold(n, p.xz);
    float soft = 0.0052 + falling(LAMP_A - q, m) + falling(LAMP_B - q, m); // the first is what the other six add up to
    vec3 r = reflect(look, n);
    vec2 hit = p.xz + r.xz * ${LAMP_HEIGHT.toFixed(1)} / max(r.y, 0.04);
    vec3 at = fold(vec3(hit.x, 0.0, hit.y), hit);
    vec3 to = (at.x < at.z * 0.4142 ? LAMP_A : LAMP_B) - fold(p, hit);
    // Flattened, because a wet surface draws its highlights out toward the light.
    vec3 away = to * vec3(1.0, 0.35, 1.0);
    vec3 ray = fold(r, hit) * vec3(1.0, 0.35, 1.0);
    float along = max(dot(ray, away), 0.0) * inversesqrt(dot(ray, ray) * dot(away, away));
    float shine = exp2(-(1.0 - along) * 49.0) / (length(to) + 4.0);
    return vec3(1.0, 0.70, 0.40) * lamps * (albedo * soft * 26.0 + wet * shine * 3.0);
  }
`;
