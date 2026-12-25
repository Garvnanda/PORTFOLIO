import { atmosphere } from './atmosphere';
import { AVENUE, AVENUE_HALF, LAMP_EVERY, QUAY, STREET } from './city';
import { NOISE, noiseMap } from './noise';
import { switches } from './switches';
import { RIVER_HALF } from '../sim/site';

/**
 * The light every surface of the city shares: the sky it reflects, the fog it fades into,
 * and the other bank as seen in water or glass. One text, so that a tower, the river below
 * it and the tarmac beside it agree about what the evening looks like.
 */
const f = (n: number) => n.toFixed(3);

export const beamUniforms = {
  beamAt: atmosphere.beamAt,
  landingDir: atmosphere.landingDir,
  searchDir: atmosphere.searchDir,
  landing: switches.landing,
  search: switches.search,
};
/** The aircraft's own lamps, falling on whatever is under or ahead of it. */
export const BEAMS = /* glsl */ `
  uniform vec3 beamAt;
  uniform vec3 landingDir;
  uniform vec3 searchDir;
  uniform float landing;
  uniform float search;
  vec3 beams(vec3 p, vec3 n) {
    vec3 to = p - beamAt;
    float d2 = dot(to, to);
    if (d2 > 160000.0) return vec3(0.0);
    to *= inversesqrt(d2);
    float facing = max(-dot(to, n), 0.0) / (d2 + 60.0);
    float wide = smoothstep(0.80, 0.985, dot(to, landingDir));
    float tight = smoothstep(0.968, 0.992, dot(to, searchDir));
    return (vec3(1.0, 0.93, 0.80) * landing * wide * wide * 2200.0 + vec3(0.86, 0.94, 1.0) * search * tight * 9000.0) * facing;
  }
`;

export const cityUniforms = () => ({
  ...beamUniforms,
  noiseMap,
  horizon: atmosphere.horizon,
  zenith: atmosphere.zenith,
  sun: atmosphere.sun,
  sunDir: atmosphere.sunDir,
  halo: atmosphere.halo,
  sunLight: atmosphere.sunLight,
  fill: atmosphere.fill,
  day: atmosphere.day,
  rain: atmosphere.rain,
  fogNear: atmosphere.fogNear,
  fogFar: atmosphere.fogFar,
  lamps: atmosphere.lamps,
  windows: switches.windows,
  streetLights: switches.streetLights,
  clock: switches.clock,
});

export const CITY_LIGHT = /* glsl */ `
  uniform vec3 horizon;
  uniform vec3 zenith;
  uniform vec3 sun;
  uniform vec3 sunDir;
  uniform float halo;
  uniform float sunLight;
  uniform vec3 fill;
  uniform float day;
  uniform float rain;
  uniform float fogNear;
  uniform float fogFar;
  uniform float lamps;
  uniform float windows;
  uniform float streetLights;
  uniform float clock;
  ${NOISE}
  ${BEAMS}
  const vec3 SODIUM = vec3(1.0, 0.56, 0.22);

  /** What a mirror pointing this way would show, without the buildings. */
  vec3 skyIn(vec3 d) {
    float h = max(d.y, 0.0);
    float s = max(dot(d, sunDir), 0.0);
    vec3 c = mix(horizon, zenith, smoothstep(0.0, 0.5, h));
    float s2 = s * s;
    float s6 = s2 * s2 * s2;
    float s12 = s6 * s6;
    float s24 = s12 * s12;
    return c + sun * halo * (0.28 * s6 + 1.6 * s24 * s24 * s12);
  }

  vec3 fogged(vec3 c, vec3 world, float depth) {
    vec2 away = world.xz - cameraPosition.xz;
    float s = max(dot(away, sunDir.xz), 0.0);
    s = s * s / max(dot(away, away) * dot(sunDir.xz, sunDir.xz), 1e-4);
    vec3 air = horizon + sun * halo * 0.30 * s * s * s;
    // Haze lies low: from above it is a floor, and towers stand out of it.
    float low = mix(1.0, 0.72, smoothstep(20.0, 160.0, world.y));
    return mix(c, air, smoothstep(fogNear, fogFar, depth) * low);
  }

  /** The city along the bank, met by a reflected ray: its outline, its windows, its lamps. */
  vec3 bankIn(vec3 p, vec3 r, float blur) {
    vec3 open = skyIn(r);
    float side = r.x > 0.0 ? 1.0 : -1.0;
    float t = (side * ${f(RIVER_HALF + 8)} - p.x) / (abs(r.x) < 1e-3 ? side * 1e-3 : r.x);
    vec3 hit = p + r * t;
    float roof = 13.0 + 34.0 * noise(vec2(hit.z * 0.021, side * 7.0)) * noise(vec2(hit.z * 0.004, 3.0 + side)) * 2.0;
    float solid = (1.0 - smoothstep(roof - 1.0 - blur * 8.0, roof + 1.0 + blur * 8.0, hit.y)) * (1.0 - smoothstep(500.0, 1500.0, t));
    vec2 cell = floor(vec2(hit.z / 4.2, hit.y / 3.5));
    float lit = step(0.70, hash(cell + 3.0)) * step(1.5, hit.y);
    lit = mix(lit, 0.26, clamp(blur + t / 320.0, 0.0, 1.0));
    vec3 wall = horizon * 0.10 + vec3(1.0, 0.62, 0.30) * lit * lamps * windows * 0.55;
    float post = abs(mod(hit.z, ${f(LAMP_EVERY)}) - ${f(LAMP_EVERY / 2)});
    float high = (hit.y - 7.0) / (2.0 + blur * 5.0);
    wall += SODIUM * exp(-post * post / (1.0 + blur * 9.0) - high * high - t / 420.0) * 2.6 * lamps * streetLights;
    return mix(open, wall, solid);
  }

  /** Light from the lamp posts of the nearest road, falling on level ground. */
  float streetLight(vec2 p) {
    float ax = abs(p.x) - ${f(QUAY)};
    float a = abs(mod(ax + ${f(AVENUE / 2)}, ${f(AVENUE)}) - ${f(AVENUE / 2)}) - 8.0;
    float s = abs(mod(p.y + ${f(STREET / 2)}, ${f(STREET)}) - ${f(STREET / 2)}) - 7.0;
    float az = mod(p.y, ${f(LAMP_EVERY)}) - ${f(LAMP_EVERY / 2)};
    float sx = mod(ax, ${f(LAMP_EVERY)}) - ${f(LAMP_EVERY / 2)};
    float one = 1.0 / (1.0 + (a * a + az * az) * 0.028);
    float two = 1.0 / (1.0 + (s * s + sx * sx) * 0.028);
    float built = smoothstep(-22.0, -6.0, ax);
    return built * (one * one * 1.25 + two * two) + 0.05 * built;
  }
`;

/** Which way the river faces at a point. The noise is `CITY_LIGHT`'s. */
export const RIPPLE = /* glsl */ `
  uniform float swell;
  vec3 ripple(vec2 p, float depth) {
    float away = 1.0 - smoothstep(60.0, 900.0, depth);
    vec2 a = noise2(p * 0.19 + clock * vec2(0.10, 0.22));
    vec2 b = noise2(p * 0.83 + clock * vec2(-0.5, 0.35));
    vec2 d = noise2(p * 2.9 + clock * vec2(0.9, -0.7));
    vec2 e = noise2(p * vec2(5.1, 8.3) + clock * vec2(-0.8, 1.3));
    vec2 tilt = (a - 0.5) * 0.05 + (b - 0.5) * 0.05 * (0.25 + 0.75 * away) + ((d - 0.5) * 0.09 + (e - 0.5) * 0.07) * (1.0 - smoothstep(30.0, 260.0, depth));
    tilt *= swell;
    // Long swell flattens to a mirror with distance, but never quite.
    return normalize(vec3(tilt.x * 0.5, 1.0, tilt.y));
  }
`;

/**
 * Where some point of a car is by now, given where on the car it is. For the cars, for the
 * light they throw on the road and for their lamps, which all have to stay together.
 */
export const DRIVE = /* glsl */ `
  uniform float driven;
  vec3 drive(vec4 start, vec4 way, vec3 on) {
    vec2 p = start.xy + way.xy * mod(start.z + driven * way.w, way.z);
    p += vec2(on.x * way.y + on.z * way.x, -on.x * way.x + on.z * way.y);
    // Up and over a bridge, nose first.
    float rise = abs(way.x) > 0.5 && abs(p.x) < ${(QUAY - AVENUE_HALF).toFixed(1)}
      ? 6.5 * pow(cos(p.x / ${(QUAY - AVENUE_HALF).toFixed(1)} * 1.5708), 2.0) : 0.0;
    return vec3(p.x, on.y + rise, p.y);
  }
`;
