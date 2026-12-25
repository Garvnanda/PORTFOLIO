import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import {
  BufferAttribute, BufferGeometry, Camera, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry, RepeatWrapping, Scene, ShaderMaterial,
  WebGLArrayRenderTarget, type WebGLRenderer,
} from 'three';
import { CITY, type Tower } from './city';
import { CITY_LIGHT, cityUniforms } from './glsl';
import { NOISE, noiseMap } from './noise';

/**
 * Every building of the city in two draw calls, walls and roofs. A building is a stack of boxes; what makes it a
 * building is its walls, and those come off a sheet of a thousand windows drawn by the
 * graphics card at start-up, one sheet per kind of building. Each wall starts at its own
 * place on the sheet, and is stretched so that a whole number of windows fits it.
 */
function erect(towers: readonly Tower[]): BufferGeometry {
  const count = towers.length * 20;
  const position = new Float32Array(count * 3);
  const normal = new Int8Array(count * 4);
  const wall = new Float32Array(count * 2); // m along the wall, m above the street
  const info = new Float32Array(count * 4); // seed, style, wall length, top
  const index = new Uint32Array(towers.length * 30);
  const roofs = towers.length * 24; // where they start in it
  let v = 0;
  let wallAt = 0;
  let roofAt = roofs;
  for (const t of towers) {
    const [x0, x1, z0, z1] = [t.x - t.w / 2, t.x + t.w / 2, t.z - t.d / 2, t.z + t.d / 2];
    // Foot of each wall, left to right as seen from outside.
    const sides = [
      [x0, z1, x1, z1, 0, 0, 1], [x1, z1, x1, z0, 1, 0, 0], [x1, z0, x0, z0, 0, 0, -1], [x0, z0, x0, z1, -1, 0, 0],
    ];
    const face = (corners: number[][], n: number[], length: number, uv: number[][]) => {
      corners.forEach((c, i) => {
        position.set(c, (v + i) * 3);
        normal.set([n[0] * 127, n[1] * 127, n[2] * 127], (v + i) * 4);
        wall.set(uv[i], (v + i) * 2);
        info.set([t.seed, t.style, length, t.to], (v + i) * 4);
      });
      index.set([v, v + 1, v + 2, v, v + 2, v + 3], n[1] ? roofAt : wallAt);
      if (n[1]) roofAt += 6;
      else wallAt += 6;
      v += 4;
    };
    for (const [ax, az, bx, bz, nx, ny, nz] of sides) {
      const length = Math.hypot(bx - ax, bz - az);
      face(
        [[ax, t.from, az], [bx, t.from, bz], [bx, t.to, bz], [ax, t.to, az]], [nx, ny, nz], length,
        [[0, t.from], [length, t.from], [length, t.to], [0, t.to]],
      );
    }
    face([[x0, t.to, z1], [x1, t.to, z1], [x1, t.to, z0], [x0, t.to, z0]], [0, 1, 0], t.w, [[0, 0], [t.w, 0], [t.w, t.d], [0, t.d]]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 4, true));
  g.setAttribute('wall', new BufferAttribute(wall, 2));
  g.setAttribute('info', new BufferAttribute(info, 4));
  g.setIndex(new BufferAttribute(index, 1));
  g.addGroup(0, roofs, 0);
  g.addGroup(roofs, towers.length * 6, 1);
  return g;
}

const CELLS = 32; // windows along each side of a sheet
const SHEET = 1024; // px
/** Pitch of the window grid, m, by `Tower.style`: curtain wall, ribbon windows, masonry, brick. */
const PITCH = [[1.5, 3.9], [2.6, 3.7], [3.3, 3.5], [2.9, 3.3]] as const;
const pick = (values: readonly string[]): string => values.map((v, i) => (i < values.length - 1 ? `kind < ${i}.5 ? ${v} : ` : v)).join('');
const PITCHES = pick(PITCH.map(([x, y]) => `vec2(${x.toFixed(2)}, ${y.toFixed(2)})`));

/**
 * One sheet of windows. Red: glass or wall. Green: how much light comes out of it, or falls
 * on it. Blue: how cold that light is. Alpha: how shaded this spot is, half being not at all.
 */
const WINDOWS = new ShaderMaterial({
  depthTest: false,
  depthWrite: false,
  uniforms: { noiseMap, layer: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform float layer;
    varying vec2 vUv;
    ${NOISE}
    float within(float at, float lo, float hi, float px) {
      return clamp((at - lo) / px + 0.5, 0.0, 1.0) * clamp((hi - at) / px + 0.5, 0.0, 1.0);
    }
    void main() {
      float kind = layer;
      vec2 pitch = ${PITCHES};
      vec2 lo = ${pick(['vec2(0.05, 0.10)', 'vec2(0.03, 0.30)', 'vec2(0.20, 0.26)', 'vec2(0.31, 0.24)'])};
      vec2 hi = ${pick(['vec2(0.95, 0.97)', 'vec2(0.97, 0.86)', 'vec2(0.80, 0.84)', 'vec2(0.69, 0.80)'])};
      float share = ${pick(['0.24', '0.36', '0.34', '0.30'])};
      float px = ${(CELLS / SHEET).toFixed(5)};
      vec2 grid = vUv * ${CELLS.toFixed(1)};
      vec2 cell = floor(grid);
      vec2 at = fract(grid);
      float seed = layer * 13.0 + 1.0;
      float pane = within(at.x, lo.x, hi.x, px) * within(at.y, lo.y, hi.y, px);

      // Whole floors are let to one tenant: light comes in runs as well as in dots.
      vec2 tenant = kind < 0.5 ? floor(cell / vec2(4.0, 1.0)) : cell;
      float on = step(1.0 - share * (0.45 + 1.1 * hash(vec2(cell.y, seed * 1.7))), hash(tenant + seed * 6.1));
      float tone = hash(cell.yx + seed * 0.7);
      // Ceiling lights above, furniture and half-drawn blinds below.
      vec2 room = (at - lo) / (hi - lo);
      float blind = step(room.y, 1.0 - 0.75 * hash(cell + 31.0) * step(0.5, hash(cell + 77.0)));
      float inner = (0.35 + 0.85 * room.y) * mix(0.45, 1.0, blind) * (0.7 + 0.6 * noise(grid * pitch * 2.1 + seed * 9.0));
      float glow = on * inner * (0.30 + 0.75 * hash(cell + 11.0));

      // A frame round the glass and a bar across it.
      vec2 rim = min(room, 1.0 - room) * (hi - lo) * pitch;
      vec2 bar = abs(room - vec2(0.5, 0.62)) * (hi - lo) * pitch;
      vec2 soft = px * pitch;
      float frame = max(1.0 - smoothstep(0.05, 0.05 + soft.x, min(rim.x, rim.y)), kind < 1.5 ? 0.0 : 1.0 - smoothstep(0.03, 0.03 + soft.x, min(bar.x, bar.y)));
      // Set back into the wall, a window shades its own head and jamb.
      vec2 reveal = smoothstep(vec2(0.0), vec2(0.10), at - lo) * smoothstep(vec2(0.0), vec2(0.16), hi - at);
      float glass = mix(1.0, 0.45 + 0.55 * reveal.x * reveal.y, step(0.5, kind)) * (1.0 - 0.8 * frame);
      // Floor slabs, and a sill that catches what falls on it.
      float wall = 1.0 - 0.35 * within(at.y, 0.0, 0.045, px);
      wall *= 1.0 + 0.9 * step(1.5, kind) * within(at.x, lo.x - 0.05, hi.x + 0.05, px) * within(at.y, lo.y - 0.07, lo.y, px);
      // Light spilling on to its own surrounds.
      float spill = on * 0.22 * exp(-7.0 * length(max(max(lo - at, at - hi), 0.0) * pitch));
      gl_FragColor = vec4(pane, mix(spill, glow * (1.0 - frame), pane), tone < 0.62 ? 0.0 : tone < 0.86 ? 0.4 : 1.0, mix(wall, glass, pane) * 0.5);
    }
  `,
});

const sheet = { value: new WebGLArrayRenderTarget(SHEET, SHEET, PITCH.length, {
  depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter,
  wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 4,
}) };

function drawWindows(gl: WebGLRenderer): void {
  const scene = new Scene();
  const quad = new PlaneGeometry(2, 2);
  const card = new Mesh(quad, WINDOWS);
  card.frustumCulled = false;
  scene.add(card);
  const camera = new Camera();
  for (let i = 0; i < PITCH.length; i++) {
    WINDOWS.uniforms.layer.value = i;
    gl.setRenderTarget(sheet.value, i);
    gl.render(scene, camera);
  }
  gl.setRenderTarget(null);
  quad.dispose();
}

const uniforms = { ...cityUniforms(), sheet: { value: sheet.value.texture } };
/** Two programs from one text: see `Ground.tsx` for why a branch would not do. */
const surface = (kind: 'WALLS' | 'ROOFS') => new ShaderMaterial({
  defines: { [kind]: '' },
  uniforms,
  vertexShader: /* glsl */ `
    attribute vec2 wall;
    attribute vec4 info;
    varying vec3 vAt;
    varying vec3 vN;
    varying vec2 vWall;
    varying vec2 vGrid;
    varying float vDepth;
    flat varying vec4 vInfo;
    flat varying vec4 vStone; // colour, how much of a mirror the glass is
    ${NOISE}
    void main() {
      vAt = position;
      vN = normal;
      vWall = wall;
      vInfo = info;
      float kind = info.y;
      vec2 pitch = ${PITCHES};
      // Stretch the grid so that a whole number of windows fits the wall.
      pitch.x = info.z / max(floor(info.z / pitch.x), 1.0);
      vGrid = (wall / pitch + floor(vec2(hash(vec2(info.x, 4.0)), hash(vec2(info.x, 5.0))) * ${CELLS.toFixed(1)})) / ${CELLS.toFixed(1)};
      float pale = hash(vec2(info.x, 1.0));
      vStone = kind < 0.5 ? vec4(mix(vec3(0.05, 0.06, 0.07), vec3(0.20, 0.21, 0.22), pale), 0.34)
        : kind < 2.5 ? vec4(mix(vec3(0.21, 0.19, 0.17), vec3(0.14, 0.145, 0.155), pale), kind < 1.5 ? 0.16 : 0.07)
        : kind < 3.5 ? vec4(mix(vec3(0.15, 0.075, 0.052), vec3(0.17, 0.125, 0.09), pale), 0.07)
        : vec4(mix(vec3(0.21, 0.19, 0.17), vec3(0.14, 0.145, 0.155), pale), 0.07);
      vec4 view = viewMatrix * vec4(position, 1.0);
      vDepth = -view.z;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2DArray sheet;
    varying vec3 vAt;
    varying vec3 vN;
    varying vec2 vWall;
    varying vec2 vGrid;
    varying float vDepth;
    flat varying vec4 vInfo;
    flat varying vec4 vStone;
    ${CITY_LIGHT}

    void main() {
      float seed = vInfo.x;
      float style = vInfo.y;
      vec3 look = normalize(vAt - cameraPosition);
      float open = smoothstep(-6.0, 55.0, vAt.y);
      vec3 sky = fill * (0.30 + 0.70 * open);
      // Low, the sun only finds what stands above its neighbours. By day all but the street gets some.
      vec3 direct = sun * sunLight * mix(smoothstep(12.0, 70.0, vAt.y), 0.3 + 0.7 * smoothstep(2.0, 15.0, vAt.y), day);
      float street = lamps * streetLights;
      vec3 c;

      #ifdef ROOFS
        vec2 grain = noise2(vAt.xz * 0.6);
        float edge = min(min(vWall.x, vInfo.z - vWall.x), 4.0);
        vec3 felt = mix(vec3(0.030, 0.032, 0.036), vec3(0.075, 0.073, 0.070), fract(seed * 91.7)) * (0.6 + 0.5 * grain.x + 0.3 * grain.y);
        felt = mix(vec3(0.11), felt, smoothstep(0.35, 0.55, edge));
        c = felt * (sky * 1.5 + direct * max(sunDir.y, 0.0) * 2.0 + beams(vAt, vN));
        // Rain on the roof.
        float pool = smoothstep(0.50, 0.85, noise(vAt.xz * 0.17 + seed * 40.0));
        float low = 1.0 - abs(look.y);
        c += skyIn(vec3(look.x, abs(look.y), look.z)) * pool * (0.03 + 0.4 * low * low * low * low);
      #else
        vec4 at = texture(sheet, vec3(vGrid, min(style, 3.0)));
        // Masonry: water stains running down from the sills, soot at the foot.
        vec2 stain = noise2(vec2(vWall.x * 0.9 + seed * 50.0, vWall.y * 0.11));
        vec3 stone = vStone.rgb * (0.62 + 0.45 * stain.x + 0.30 * stain.y);
        vec3 light = sky * mix(0.35, 1.0, smoothstep(0.0, 5.0, vWall.y)) + direct * max(dot(vN, sunDir), 0.0)
          + SODIUM * street * (0.55 * exp(-vWall.y / 7.0) + 0.02) + beams(vAt, vN);
        c = stone * light;

        if (style < 3.5) {
          float home = windows * smoothstep(0.3, 0.8, lamps);
          float mirror = vStone.a;
          bool shop = vWall.y < 4.4 && style > 0.5;
          float h = 0.0;
          if (shop) { // street level
            float bays = max(floor(vInfo.z / 6.5), 1.0);
            vec2 bay = vec2(vWall.x / vInfo.z * bays, vWall.y / 4.4);
            h = fract(floor(bay.x) * 0.618 + seed * 37.0);
            float x = abs(fract(bay.x) - 0.5);
            at.r = (1.0 - smoothstep(0.43, 0.45, x)) * step(0.08, bay.y) * step(bay.y, 0.74);
            at.g = step(fract(h * 7.3), 0.62) * (0.55 + 0.5 * bay.y) * (0.7 + 0.6 * stain.y) * 1.2 * at.r;
            at.b = step(0.8, fract(h * 13.1)) * 0.6;
            at.a = 0.5;
            float sign = (1.0 - smoothstep(0.44, 0.46, x)) * step(0.78, bay.y) * step(bay.y, 0.93);
            vec3 hue = h < 0.3 ? vec3(1.0, 0.18, 0.10) : h < 0.5 ? vec3(0.15, 0.75, 0.80) : h < 0.7 ? vec3(1.0, 0.62, 0.15) : vec3(0.0);
            c = mix(c, hue * lamps * windows * 0.8 + c * 0.4, sign);
          }
          at.r *= smoothstep(0.2, 0.7, vInfo.w - vWall.y - 0.5);
          vec3 bulb = mix(vec3(1.0, 0.62, 0.30), vec3(0.62, 0.80, 1.0), at.b) * at.g * home;
          vec3 seen = vec3(0.0);
          // Panes hang a hair out of true, which is what breaks a reflection up.
          vec3 n = vN;
          if (vDepth < 500.0) {
            float tilt = (hash(floor(vGrid * ${CELLS.toFixed(1)}) + 5.0) - 0.5) * 0.05;
            n = normalize(n + vec3(tilt, tilt * 0.6, -tilt));
          }
          vec3 r = reflect(look, n);
          float across = noise(vec2((r.x - r.z) * 6.0, seed * 5.0));
          seen = mix(horizon * 0.16 + SODIUM * street * 0.02, skyIn(r), smoothstep(-0.02, 0.05, r.y - 0.16 * across * (1.0 - open)));
          float graze = 1.0 - abs(dot(look, vN));
          float fresnel = mirror + (1.0 - mirror) * graze * graze * graze * graze * graze;
          vec3 glass = (vec3(0.010) * sky + seen * fresnel) * at.a * 2.0 + bulb * (1.0 - fresnel * 0.6);
          c = mix((c + stone * bulb) * at.a * 2.0, glass, at.r);
        }
        c *= 0.75 + 0.25 * smoothstep(0.0, 0.8, min(vWall.x, vInfo.z - vWall.x));
      #endif
      gl_FragColor = vec4(fogged(c, vAt, vDepth), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

const SURFACES = [surface('WALLS'), surface('ROOFS')];

const BLOCKS = erect(CITY.towers);

export function Buildings() {
  const gl = useThree((s) => s.gl);
  useLayoutEffect(() => drawWindows(gl), [gl]);
  return <mesh geometry={BLOCKS} material={SURFACES} frustumCulled={false} />;
}
