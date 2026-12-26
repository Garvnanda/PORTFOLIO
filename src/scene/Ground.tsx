import { BufferAttribute, BufferGeometry, LinearFilter, LinearMipmapLinearFilter, CanvasTexture, ShaderMaterial } from 'three';
import { DECK, PADS } from '../sim/pad';
import { ISLAND, ISLANDS, RIVER_HALF, WATER_LEVEL } from '../sim/site';
import { atmosphere } from './atmosphere';
import { AVENUE, AVENUE_HALF, CITY, PAVEMENT, QUAY, STREET, STREET_HALF } from './city';
import { CITY_LIGHT, cityUniforms } from './glsl';
import { LAMPLIGHT } from './surface';
import { switches } from './switches';
import { DAY_SUN } from './themes';

/**
 * Everything underfoot: river, embankments, streets, pavements, courts. The streets are drawn
 * from the same constants the buildings are placed by.
 *
 * Four shaders and four draw calls, not one of each. Windows compiles a branch with a texture
 * read in it by running both sides, so as one shader every pavement also paid for the river.
 *
 * What stands on it darkens it. `shade` draws the city from above once, at start-up, and
 * blurs it: the contact shadows of four thousand boxes for one texture read, and in another
 * channel of it the shadows they throw by day.
 */
const FAR = 20000; // m
/** m, the paving round each pad. */
const APRON = 21.75;
const f = (n: number) => n.toFixed(3);
const KINDS = ['RIVER', 'BANK', 'STREET', 'ISLAND'] as const;
type Kind = (typeof KINDS)[number];

function land(): BufferGeometry {
  const position: number[] = [];
  /** Where on the ground round its own pad a point is. The four are paved and lit alike. */
  const own: number[] = [];
  const index: number[] = [];
  const g = new BufferGeometry();
  let from = 0;
  /** Everything added since the last call is of this kind. */
  const these = (kind: Kind) => {
    g.addGroup(from, index.length - from, KINDS.indexOf(kind));
    from = index.length;
  };
  const quad = (...corners: [number, number, number][]) => {
    const first = position.length / 3;
    for (const c of corners) position.push(...c);
    own.push(0, 0, 0, 0, 0, 0, 0, 0);
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const flat = (x0: number, x1: number, z0: number, z1: number, y: number) =>
    quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
  flat(RIVER_HALF, FAR, -FAR, FAR, 0);
  flat(-FAR, -RIVER_HALF, -FAR, FAR, 0);
  these('STREET');
  const deep = WATER_LEVEL - 0.5;
  quad([RIVER_HALF, deep, FAR], [RIVER_HALF, 0, FAR], [RIVER_HALF, 0, -FAR], [RIVER_HALF, deep, -FAR]);
  quad([-RIVER_HALF, deep, -FAR], [-RIVER_HALF, 0, -FAR], [-RIVER_HALF, 0, FAR], [-RIVER_HALF, deep, FAR]);
  // The islands: a fan each, and the wall round it.
  const rim: [number, number][] = [];
  const turns = 40;
  for (let i = 0; i < turns; i++) {
    const a = (i / turns) * Math.PI * 2;
    rim.push([Math.sin(a) * ISLAND.half, Math.cos(a) * ISLAND.half + (Math.cos(a) >= 0 ? 1 : -1) * ISLAND.reach]);
  }
  for (const mid of ISLANDS) {
    rim.forEach(([x, z], i) => {
      const [nx, nz] = rim[(i + 1) % turns];
      quad([x, deep, z + mid], [nx, deep, nz + mid], [nx, 0, nz + mid], [x, 0, z + mid]);
    });
  }
  these('BANK');
  const fan = (edge: readonly [number, number][], cx: number, y: number, cz: number) =>
    edge.forEach(([x, z], i) => {
      const [nx, nz] = edge[(i + 1) % edge.length];
      const first = position.length / 3;
      own.push(0, 0, x, z, nx, nz);
      position.push(cx, y, cz, cx + x, y, cz + z, cx + nx, y, cz + nz);
      index.push(first, first + 1, first + 2);
    });
  for (const mid of ISLANDS) fan(rim, 0, 0, mid);
  const apron = rim.map((_, i): [number, number] => [Math.sin((i / turns) * Math.PI * 2) * APRON, Math.cos((i / turns) * Math.PI * 2) * APRON]);
  // On the roof and in the park, where there is no island to lay it on.
  for (const p of PADS) if (p.x !== 0) fan(apron, p.x, p.elevation - DECK + 0.04, p.z);
  these('ISLAND');
  // Last, so that the island and the banks have already hidden what they hide of it.
  flat(-RIVER_HALF - 1, RIVER_HALF + 1, -FAR, FAR, WATER_LEVEL);
  these('RIVER');
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('own', new BufferAttribute(new Float32Array(own), 2));
  g.setIndex(index);
  return g;
}

/** The patch of city the shading covers. Two to three metres a texel. */
const MAP = { x: 880, from: -900, to: 1660, w: 768, h: 1280 } as const;

function shade(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = MAP.w;
  canvas.height = MAP.h;
  // On the CPU, and each blur over one path. Drawn on the graphics chip, a filtered fill per
  // tree is a full-size pass per tree, which hung an Intel laptop's driver at every start.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const kx = MAP.w / (MAP.x * 2);
  const kz = MAP.h / (MAP.to - MAP.from);
  const { trees, parks } = CITY;
  const towers = CITY.towers.concat(CITY.halls.filter((t) => t.from === 0));
  // Red: how much of the sky is left.
  ctx.fillStyle = '#ff00ff';
  ctx.fillRect(0, 0, MAP.w, MAP.h);
  ctx.globalCompositeOperation = 'multiply';
  const blocks = (blur: number, grow: number, shade: string) => {
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = shade;
    ctx.beginPath();
    for (const t of towers) {
      if (t.from > 0) continue;
      ctx.rect((t.x - t.w / 2 - grow + MAP.x) * kx, (t.z - t.d / 2 - grow - MAP.from) * kz, (t.w + grow * 2) * kx, (t.d + grow * 2) * kz);
    }
    ctx.fill();
  };
  blocks(5, 1, 'rgb(130 255 255)');
  blocks(1.4, 0.5, 'rgb(90 255 255)');
  ctx.filter = 'blur(1px)';
  ctx.fillStyle = 'rgb(120 255 255)';
  ctx.beginPath();
  for (const t of trees) {
    const [x, z, r] = [(t.x + MAP.x) * kx, (t.z - MAP.from) * kz, 3 * t.scale * kx + 0.6];
    ctx.moveTo(x + r, z);
    ctx.arc(x, z, r, 0, Math.PI * 2);
  }
  ctx.fill();
  // Blue: how much of the day's sun. Every building's footprint, drawn out away from it.
  ctx.filter = 'blur(0.6px)';
  ctx.fillStyle = 'rgb(255 255 0)';
  ctx.beginPath();
  for (const t of towers) {
    const reach = (t.to * -1) / DAY_SUN.y;
    const [x0, x1, z0, z1] = [t.x - t.w / 2, t.x + t.w / 2, t.z - t.d / 2, t.z + t.d / 2];
    // The outline of a box slid along a diagonal is six corners of the two.
    const [dx, dz] = [DAY_SUN.x * reach, DAY_SUN.z * reach];
    const from = dx * dz > 0 ? [[x1, z0], [x0, z0], [x0, z1]] : [[x0, z0], [x1, z0], [x1, z1]];
    const [a, b, c] = dz < 0 ? from.map(([x, z]) => [x0 + x1 - x, z0 + z1 - z]) : from;
    [a, b, c, [c[0] + dx, c[1] + dz], [x0 + x1 - b[0] + dx, z0 + z1 - b[1] + dz], [a[0] + dx, a[1] + dz]].forEach(([x, z], i) =>
      i ? ctx.lineTo((x + MAP.x) * kx, (z - MAP.from) * kz) : ctx.moveTo((x + MAP.x) * kx, (z - MAP.from) * kz),
    );
    ctx.closePath();
  }
  ctx.fill('nonzero');
  // Green: grass.
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'none';
  ctx.fillStyle = '#00ff00';
  const w = (AVENUE - (AVENUE_HALF + PAVEMENT) * 2) * kx;
  const d = (STREET - (STREET_HALF + PAVEMENT) * 2) * kz;
  for (const p of parks) ctx.fillRect((p.x + MAP.x) * kx - w / 2, (p.z - MAP.from) * kz - d / 2, w, d);
  const texture = new CanvasTexture(canvas);
  texture.flipY = false;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return texture;
}

const FRAGMENT = /* glsl */ `
  uniform sampler2D shade;
  uniform vec3 fieldA;
  uniform vec3 fieldB;
  uniform float compound;
  uniform float swell;
  varying vec3 vAt;
  varying vec2 vOwn;
  varying float vDepth;
  ${CITY_LIGHT}
  ${LAMPLIGHT.replace('uniform float lamps;', '')}

  float line(float d, float w) {
    float px = fwidth(d);
    return (1.0 - smoothstep(w, w + px * 1.5, abs(d))) * min(1.0, w * 2.0 / px);
  }

  vec3 river(vec3 look) {
    float away = 1.0 - smoothstep(60.0, 900.0, vDepth);
    vec2 p = vAt.xz;
    vec2 a = noise2(p * 0.19 + clock * vec2(0.10, 0.22));
    vec2 b = noise2(p * 0.83 + clock * vec2(-0.5, 0.35));
    vec2 d = noise2(p * 2.9 + clock * vec2(0.9, -0.7));
    vec2 e = noise2(p * vec2(5.1, 8.3) + clock * vec2(-0.8, 1.3));
    vec2 tilt = (a - 0.5) * 0.05 + (b - 0.5) * 0.05 * (0.25 + 0.75 * away) + ((d - 0.5) * 0.09 + (e - 0.5) * 0.07) * (1.0 - smoothstep(30.0, 260.0, vDepth));
    tilt *= swell;
    // Long swell flattens to a mirror with distance, but never quite.
    vec3 n = normalize(vec3(tilt.x * 0.5, 1.0, tilt.y));
    vec3 r = reflect(look, n);
    r.y = abs(r.y);
    float graze = 1.0 - max(dot(-look, n), 0.0);
    float fresnel = 0.03 + 0.97 * graze * graze * graze * graze * graze;
    vec3 seen = bankIn(vAt, r, clamp(0.50 + vDepth / 1200.0, 0.0, 0.85));
    vec3 deep = (horizon * 0.10 + zenith * 0.16) * vec3(0.75, 1.0, 1.05);
    vec3 c = mix(deep, seen, fresnel);
    c += SODIUM * lamps * streetLights * 0.018 * smoothstep(40.0, 72.0, abs(vAt.x));
    c += beams(vAt, vec3(0.0, 1.0, 0.0)) * vec3(0.020, 0.030, 0.030);
    return c;
  }

  void main() {
    vec3 look = normalize(vAt - cameraPosition);
    vec3 c;
    float x = vAt.x;
    float z = vAt.z;
    vec3 up = fill;
    #if defined(RIVER)
      c = river(look);
    #elif defined(BANK)
      // Embankment: granite blocks, green where the river reaches.
      vec2 at = vec2(abs(x) > ${f(RIVER_HALF - 0.5)} ? z : atan(x, mod(z + ${f(ISLANDS[1] / 2)}, ${f(ISLANDS[1])}) - ${f(ISLANDS[1] / 2)}) * 34.0, vAt.y);
      float joint = max(line(fract(at.x / 1.9 + floor(at.y / 0.6) * 0.5) - 0.5, 0.01), line(fract(at.y / 0.6) - 0.5, 0.03));
      c = vec3(0.10, 0.10, 0.095) * (0.5 + 0.8 * noise(at * 1.3)) * (1.0 - 0.5 * joint);
      c = mix(vec3(0.02, 0.03, 0.02), c, smoothstep(-2.3, -1.4, vAt.y));
      c *= up + SODIUM * lamps * streetLights * 0.12 + beams(vAt, -look) * 0.6;
    #else
      vec2 p = vAt.xz;
      float ax = abs(x);
      float broad = noise(p * 0.021);
      float patchy = noise(p * 0.11 + 7.0);
      float fine = noise(p * 0.9);
      float grit = noise(p * 6.1) * 0.6 + noise(p * 23.0) * 0.4;
      grit = mix(0.5, grit, 1.0 - smoothstep(25.0, 160.0, vDepth));
      #ifdef STREET
      vec2 uv = vec2((x + ${f(MAP.x)}) / ${f(MAP.x * 2)}, (z - ${f(MAP.from)}) / ${f(MAP.to - MAP.from)});
      vec2 held = clamp(uv, 0.0, 1.0);
      vec4 s = held == uv ? texture2D(shade, uv) : vec4(0.8, 0.0, 0.7, 1.0);
      float sky = s.r;
      float sunny = s.b;
      #else
      float sky = 1.0;
      float sunny = 1.0;
      #endif
      vec3 direct = sun * sunLight * day * max(sunDir.y, 0.0) * sunny;
      vec3 n = vec3(0.0, 1.0, 0.0);
      float wet = 0.0;
      float lampOn = 0.0;
      vec3 grass = mix(fieldA, fieldB, clamp(0.15 + 0.7 * (broad - 0.3) + 0.5 * (fine - 0.5), 0.0, 1.0)) * (0.55 + 0.9 * grit) * (0.7 + 0.6 * patchy);
      vec3 tarmac = vec3(0.040, 0.041, 0.044) * (0.6 + 0.75 * grit) * (0.75 + 0.5 * patchy);
      vec3 stone = vec3(0.115, 0.112, 0.105) * (0.65 + 0.6 * grit) * (0.75 + 0.5 * patchy);

      #ifdef ISLAND
        // The island: lawn, a ring road, and the apron round the pad.
        float r = length(vOwn);
        float along = max(abs(vOwn.y) - ${f(ISLAND.reach)}, 0.0);
        float shore = ${f(ISLAND.half)} - length(vec2(vOwn.x, along));
        c = grass;
        float path = line(shore - 4.2, 1.5);
        c = mix(c, stone, path);
        c = mix(c, stone * 1.25, 1.0 - smoothstep(0.7, 0.75, shore));
        float paved = 1.0 - smoothstep(${f(APRON - 0.15)}, ${f(APRON)}, r);
        wet = max(paved, path * 0.5) * (0.30 + 0.70 * smoothstep(0.50, 0.66, noise(p * 0.21 + 11.0)));
        // Slabs, with their joints; oil and tyre marks where things have stood.
        vec2 slab = abs(fract(vOwn / 5.4) - 0.5) * 5.4;
        float joint = max(line(slab.x - 2.7, 0.035), line(slab.y - 2.7, 0.035));
        vec3 apron = tarmac * 1.7 * (1.0 - 0.55 * joint) * (0.8 + 0.45 * hash(floor(vOwn / 5.4 + 0.5)));
        apron = mix(apron, vec3(0.32, 0.22, 0.04) * (0.5 + 0.7 * grit), line(r - 20.4, 0.28));
        // The edge of what is kept clear for it, broad enough to be seen from the next pad.
        apron = mix(apron, vec3(0.50) * (0.6 + 0.6 * grit), line(r - 13.0, 0.34) * step(0.4, fract(atan(vOwn.x, vOwn.y) * 3.8197)));
        c = mix(c, apron, paved);
        sky = 0.45 + 0.55 * smoothstep(7.6, 12.5, r);
        wet = max(wet, rain * (0.35 + 0.5 * path + 0.5 * paved));
        vec2 bump = noise2(p * 2.7) - 0.5;
        n = normalize(vec3(bump.x * 0.18, 1.0, bump.y * 0.18));
        vec3 dry = c * 1.7 + 0.006;
        c *= (1.0 - 0.45 * wet) * (up * sky + direct) + beams(vAt, n);
        if (r < 60.0) c += (1.0 - smoothstep(30.0, 60.0, r)) * compound * lamplight(vec3(vOwn.x, 0.0, vOwn.y), look, n, dry, wet);
      #else
        lampOn = streetLight(p) * lamps * streetLights;
        float a = abs(mod(ax - ${f(QUAY - AVENUE / 2)}, ${f(AVENUE)}) - ${f(AVENUE / 2)});
        float t = abs(mod(z + ${f(STREET / 2)}, ${f(STREET)}) - ${f(STREET / 2)});
        float onA = step(a, ${f(AVENUE_HALF)}) * step(${f(QUAY - 20)}, ax);
        float onT = step(t, ${f(STREET_HALF)}) * step(${f(QUAY)}, ax);
        float road = max(onA, onT);
        float cross = onA * onT;
        float walk = max(step(a, ${f(AVENUE_HALF + PAVEMENT)}), step(t, ${f(STREET_HALF + PAVEMENT)}) * step(${f(QUAY)}, ax));
        if (ax < ${f(QUAY)}) walk = 1.0;
        vec3 court = mix(stone * 0.55, tarmac * 1.2, step(0.5, hash(floor(vec2(ax - ${f(QUAY)}, z) / vec2(${f(AVENUE)}, ${f(STREET)})))));
        c = mix(court, grass, s.g);
        vec2 flag = abs(fract(p / 1.6) - 0.5);
        float gap = max(flag.x, flag.y);
        c = mix(c, stone * (1.0 - 0.3 * smoothstep(0.47, 0.49, gap) * (1.0 - smoothstep(15.0, 70.0, vDepth))), walk);
        // Kerbs catch the light a road does not.
        float kerb = max(line(a - ${f(AVENUE_HALF + 0.12)}, 0.14) * (1.0 - onT), line(t - ${f(STREET_HALF + 0.12)}, 0.14) * (1.0 - onA) * step(${f(QUAY)}, ax));
        c = mix(c, vec3(0.20), kerb);
        // Paint, worn by whatever drove over it.
        float worn = 0.35 + 0.65 * smoothstep(0.25, 0.6, noise(p * 1.9 + 3.0));
        float clear = 1.0 - step(t, ${f(STREET_HALF + 4)}) * onA;
        float mark = onA * clear * max(line(a, 0.09), line(a - 3.5, 0.07) * step(0.5, fract(z / 9.0)));
        mark = max(mark, onT * (1.0 - onA) * step(${f(AVENUE_HALF + 4)}, a) * line(t, 0.08) * step(0.45, fract(x / 8.0)));
        float zebra = onA * (1.0 - onT) * step(t, ${f(STREET_HALF + 3.4)}) * step(${f(STREET_HALF + 0.6)}, t) * step(0.5, fract(a / 1.2));
        zebra = max(zebra, onT * (1.0 - onA) * step(a, ${f(AVENUE_HALF + 3.4)}) * step(${f(AVENUE_HALF + 0.6)}, a) * step(0.5, fract(t / 1.2)));
        zebra *= 1.0 - smoothstep(180.0, 500.0, vDepth) * 0.6;
        vec3 surface = mix(tarmac, vec3(0.34, 0.33, 0.30), max(mark, zebra) * worn * (1.0 - cross));
        c = mix(c, surface, road);
        wet = road * (0.45 + 0.55 * smoothstep(0.45, 0.65, noise(p * 0.16 + 5.0)));
        wet = max(wet, rain * (0.25 + 0.65 * road));
        vec2 bump = noise2(p * 1.9) - 0.5;
        n = normalize(vec3(bump.x * 0.12, 1.0, bump.y * 0.12));
        // Beyond the shading map the city goes on as light and dark.
        c *= 1.0 - 0.35 * wet;
        c = c * (up * sky + direct + beams(vAt, n) + SODIUM * lampOn * 2.1 * (0.35 + 0.65 * sky));
        // Shop windows on the pavement in front of them.
        c += stone * vec3(1.0, 0.66, 0.36) * lamps * windows * walk * (1.0 - s.r) * 0.55;
        float further = smoothstep(${f(MAP.x - 90)}, ${f(MAP.x + 60)}, ax) + smoothstep(${f(MAP.to - 90)}, ${f(MAP.to)}, z) + smoothstep(${f(-MAP.from - 90)}, ${f(-MAP.from)}, -z);
        c += SODIUM * lamps * windows * 0.05 * min(further, 1.0) * smoothstep(0.35, 0.8, noise(p * 0.013) * noise(p * 0.05 + 9.0) * 2.0);
      #endif
      // Wet ground gives the evening back, more so the lower you look across it.
      if (wet > 0.0) {
        vec3 r = reflect(look, n);
        r.y = abs(r.y);
        float graze = 1.0 - max(dot(-look, n), 0.0);
        float fresnel = 0.02 + 0.75 * graze * graze * graze * graze * graze;
        c += skyIn(r) * wet * wet * fresnel * sky;
        c += SODIUM * lampOn * wet * 0.10;
      }
    #endif
    gl_FragColor = vec4(fogged(c, vAt, vDepth), 1.0);
    #include <colorspace_fragment>
  }
`;

const VERTEX = /* glsl */ `
  attribute vec2 own;
  varying vec3 vAt;
  varying vec2 vOwn;
  varying float vDepth;
  void main() {
    vAt = position;
    vOwn = own;
    vec4 view = viewMatrix * vec4(position, 1.0);
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

const LAND = land();
const UNIFORMS = { ...cityUniforms(), fieldA: atmosphere.fieldA, fieldB: atmosphere.fieldB, compound: switches.compound, swell: switches.swell, shade: { value: shade() } };
/** The paving in the park lies on the street's own surface. */
const OVERLAY = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 } as const;
const MATERIALS = KINDS.map((kind) => new ShaderMaterial({ defines: { [kind]: '' }, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: UNIFORMS, ...(kind === 'ISLAND' && OVERLAY) }));

export function Ground() {
  return <mesh geometry={LAND} material={MATERIALS} frustumCulled={false} renderOrder={1} />;
}
