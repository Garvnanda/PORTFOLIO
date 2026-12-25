import { BackSide, ShaderMaterial } from 'three';
import { atmosphere } from './atmosphere';
import { NOISE, noiseMap } from './noise';
import { switches } from './switches';

/**
 * The sky: a gradient dome with a sun, a cloud layer and stars, all in one
 * fragment shader. Nothing to download or license.
 *
 * Its horizon colour *is* the fog colour — both read `atmosphere.horizon` — which
 * is what makes the draw-distance cut invisible.
 */

/** Outside the fog, inside the camera's 25km far plane. */
const RADIUS = 20000; // m

const VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  uniform vec3 horizon;
  uniform vec3 zenith;
  uniform vec3 sunDir;
  uniform vec3 sun;
  uniform float halo;
  uniform float clouds;
  uniform float stars;
  uniform float day;
  uniform float drifted;
  varying vec3 vDir;

${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    vec3 col = mix(horizon, zenith, smoothstep(0.0, 0.5, h));

    float s = max(dot(d, sunDir), 0.0);
    float disc = smoothstep(0.99982, 0.9999, s);
    // The wide glow is repeated in the ground's fog, or the difference between the two
    // would draw the edge of the world. The tight one is lifted clear of it instead.
    float lift = smoothstep(0.0, 0.03, h);
    vec3 low = normalize(vec3(sunDir.x, 0.0, sunDir.z));
    float along = max(dot(normalize(vec3(d.x, 0.0, d.z)), low), 0.0);
    col += sun * halo * (0.30 * pow(along, 6.0) * exp(-h * 9.0) + lift * (0.10 * pow(s, 12.0) + 0.5 * pow(s, 260.0)));

    // A flat layer seen in perspective, dissolving before it reaches the
    // horizon where it would alias into stripes.
    vec2 p = d.xz / (h + 0.12) * 1.1 + drifted * vec2(0.0016, 0.0007);
    p += 0.9 * noise2(p * 0.7);
    float n = noise(p) * 0.46 + noise(p * 2.3 + 7.0) * 0.27 + noise(p * 5.1 + 3.0) * 0.16 + noise(p * 11.7) * 0.11;
    float cover = smoothstep(0.36, 0.66, n) * smoothstep(0.01, 0.16, h) * clouds;
    // Density a step nearer the light: thinner there means this edge catches it.
    vec2 toward = normalize(sunDir.xz) * 0.35;
    float edge = clamp((n - noise(p + toward) * 0.46 - noise(p * 2.3 + toward * 2.3 + 7.0) * 0.27 - 0.13) * 3.2, 0.0, 1.0);
    vec3 body = mix(zenith * 0.55, horizon, 0.22 + 0.4 * (1.0 - h)) * (1.15 - 0.75 * smoothstep(0.45, 0.8, n));
    // By day the tops are white and only what is thick is grey underneath.
    body = mix(body, vec3(0.86, 0.89, 0.93) * (1.18 - 0.62 * smoothstep(0.42, 0.85, n)) + 0.18 * edge, day * 0.9);
    vec3 lit = body + sun * halo * edge * (0.10 + 0.9 * pow(s, 5.0));
    col = mix(col, lit, cover * 0.94);

    if (stars > 0.0) {
      vec2 g = d.xz / (h + 0.35) * 90.0;
      float r = hash(floor(g));
      float star = step(0.985, r) * smoothstep(0.32, 0.0, length(fract(g) - 0.5));
      col += star * fract(r * 91.7) * stars * (1.0 - cover) * smoothstep(0.04, 0.3, h);
    }
    // Never darker than its own halo, which has already been added above.
    col = mix(col, max(col, sun) * 2.5, disc * min(halo * 2.0, 1.0) * lift * (1.0 - cover));

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

// Built here rather than as <shaderMaterial>: R3F copies each uniform it is handed, so
// a colour stays shared with `atmosphere` but a plain number freezes at its first value.
const MATERIAL = new ShaderMaterial({
  side: BackSide,
  depthWrite: false,
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  uniforms: {
    noiseMap,
    horizon: atmosphere.horizon,
    zenith: atmosphere.zenith,
    sunDir: atmosphere.sunDir,
    sun: atmosphere.sun,
    halo: atmosphere.halo,
    clouds: atmosphere.clouds,
    stars: atmosphere.stars,
    day: atmosphere.day,
    drifted: switches.drifted,
  },
});

/**
 * Drawn last of the opaque world, not first. Painted as a backdrop, this shader ran for
 * every pixel the cockpit and the ground then covered, which is most of them.
 */
export function Sky() {
  return (
    <mesh renderOrder={2} frustumCulled={false} material={MATERIAL}>
      <sphereGeometry args={[RADIUS, 20, 12]} />
    </mesh>
  );
}
