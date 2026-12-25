import { useEffect } from 'react';
import {
  Color, CustomBlending, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, MeshLambertMaterial, OneFactor,
  OneMinusSrcAlphaFactor, ShaderMaterial, Vector3,
  type BufferGeometry,
} from 'three';
import { DECK, PADS, ROOF } from '../sim/pad';
import { ISLANDS, RIVER_HALF, WATER_LEVEL } from '../sim/site';
import { useGame } from '../store/useGame';
import { Buildings } from './Buildings';
import { AVENUE, AVENUE_HALF, bridgeRise, BRIDGES, CARS, CITY, LAMP_EVERY, PYLONS, QUAY, STREET_HALF, VEHICLES } from './city';
import { atmosphere } from './atmosphere';
import { CityLights } from './CityLights';
import { CITY_LIGHT, cityUniforms, DRIVE } from './glsl';
import { MeshBuilder } from './meshKit';
import { STREET_GLOW, weather } from './surface';
import { switches } from './switches';
import { Terminals } from './Terminal';
import { addTree, paintTrees } from './trees';

/**
 * What stands in and moves through the streets. Each kind of thing is one draw call for the
 * whole city.
 */

function plant(): BufferGeometry {
  const cards = new MeshBuilder();
  const uv: number[] = [];
  CITY.trees.forEach((at, i) =>
    cards.within([at.x, 0, at.z], [0, at.rotY, 0], () => addTree(cards, uv, i), at.scale),
  );
  const g = cards.build();
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

const STEEL = '#4a5054';
const CONCRETE = '#5b5a55';
const ROAD = '#1d1f22';
const PALE = '#9a9c98';

/** Lamp posts along the river and the three bridges. */
function furnish(): BufferGeometry {
  const b = new MeshBuilder();
  for (const side of [-1, 1]) {
    for (const column of [0, 1]) {
      for (const kerb of [-1, 1]) {
        const x = side * (QUAY + column * AVENUE) + kerb * (AVENUE_HALF + 1);
        for (let z = -496; z < 1056; z += LAMP_EVERY) {
          b.tube([x, 0, z], [x, 7.6, z], 0.12, STEEL, 4, 0.07);
          b.tube([x, 7.5, z], [x - kerb * 1.9, 7.9, z], 0.06, STEEL, 3);
        }
      }
    }
    // A parapet along each embankment.
    for (const z of [-612, -12, 588, 1188]) b.box([0.5, 0.95, 600], [side * (RIVER_HALF + 0.3), 0.48, z], CONCRETE);
  }

  // How anybody who does not fly gets to the islands.
  for (const mid of ISLANDS) {
    b.box([RIVER_HALF - 28, 0.5, 5], [RIVER_HALF - 21, -0.2, mid + 50], CONCRETE);
    for (const z of [47.6, 52.4]) b.box([RIVER_HALF - 28, 0.9, 0.16], [RIVER_HALF - 21, 0.4, mid + z], STEEL);
    for (const x of [42, 54, 66]) b.box([1.2, 3, 4], [x, -1.8, mid + 50], CONCRETE);
  }
  // The wall round the edge of the roof that has a pad on it.
  const roof = PADS.find((p) => p.elevation > DECK)!;
  const top = CITY.towers.find((t) => t.x === roof.x && t.z === roof.z)!;
  for (const s of [-1, 1]) {
    b.box([top.w, 1.1, 0.4], [top.x, ROOF + 0.55, top.z + s * (top.d / 2 - 0.2)], CONCRETE);
    b.box([0.4, 1.1, top.d], [top.x + s * (top.w / 2 - 0.2), ROOF + 0.55, top.z], CONCRETE);
  }

  const reach = QUAY - AVENUE_HALF;
  const steps = 26;
  const deck = STREET_HALF + 2.4;
  BRIDGES.forEach((at, n) => {
    b.within([0, 0, at], [0, 0, 0], () => {
      for (let i = 0; i < steps; i++) {
        const [x0, x1] = [-reach + (i / steps) * reach * 2, -reach + ((i + 1) / steps) * reach * 2];
        const [y0, y1] = [bridgeRise(x0) + 0.03, bridgeRise(x1) + 0.03];
        const strip = (z0: number, z1: number, lift: number, paint: string) =>
          b.quad(
            [new Vector3(x0, y0 + lift, z1), new Vector3(x1, y1 + lift, z1), new Vector3(x1, y1 + lift, z0), new Vector3(x0, y0 + lift, z0)],
            paint,
          );
        strip(-STREET_HALF, STREET_HALF, 0, ROAD);
        if (i % 2) strip(-0.1, 0.1, 0.02, PALE);
        for (const s of [-1, 1]) {
          strip(Math.min(s * STREET_HALF, s * deck), Math.max(s * STREET_HALF, s * deck), 0.15, CONCRETE);
          // Girder, rail and the posts that hold it.
          const [f, k] = s > 0 ? [new Vector3(x0, 0, s * deck), new Vector3(x1, 0, s * deck)] : [new Vector3(x1, 0, s * deck), new Vector3(x0, 0, s * deck)];
          const [fy, ky] = s > 0 ? [y0, y1] : [y1, y0];
          b.quad([f.clone().setY(fy - 1.7), k.clone().setY(ky - 1.7), k.clone().setY(ky + 0.16), f.clone().setY(fy + 0.16)], STEEL);
          b.tube([x0, y0 + 1.2, s * deck], [x1, y1 + 1.2, s * deck], 0.07, PALE, 4);
          b.tube([x0, y0, s * deck], [x0, y0 + 1.2, s * deck], 0.05, STEEL, 3);
          if (i % 5 === 2) b.tube([x0, y0, s * (deck - 0.3)], [x0, y0 + 7, s * (deck - 0.3)], 0.1, STEEL, 4, 0.06);
        }
        b.quad([new Vector3(x0, y0 - 1.7, -deck), new Vector3(x1, y1 - 1.7, -deck), new Vector3(x1, y1 - 1.7, deck), new Vector3(x0, y0 - 1.7, deck)], ROAD);
      }
      if (n > 0) {
        for (const x of [-44, -15, 15, 44]) b.box([3.4, bridgeRise(x) - WATER_LEVEL, deck * 1.5], [x, (bridgeRise(x) + WATER_LEVEL - 1.7) / 2, 0], CONCRETE);
        return;
      }
      // The one in the middle is hung from two towers.
      for (const x of PYLONS) {
        const foot = bridgeRise(x);
        const top = 47;
        for (const s of [-1, 1]) {
          b.tube([x, WATER_LEVEL - 1, s * (deck + 2.6)], [x, top, s * 1.7], 1.5, PALE, 8, 0.85);
          for (let k = 1; k <= 8; k++) {
            for (const way of [-1, 1]) {
              const to = x + way * (k * 5.4);
              if (Math.abs(to) > reach) continue;
              b.tube([x, top - 1.5 - (8 - k) * 1.7, s * 1.9], [to, bridgeRise(to) + 0.2, s * deck], 0.055, PALE, 3);
            }
          }
        }
        b.box([1.7, 1.6, 6], [x, top - 2, 0], PALE);
        b.box([2.2, 1.6, deck * 2 + 5], [x, foot - 2.4, 0], PALE);
        b.box([7, 3.4, deck * 2 + 9], [x, WATER_LEVEL + 0.6, 0], CONCRETE);
      }
    });
  });
  return b.build();
}

/** Every car in the city as copies of one shape, whose corners `VEHICLES` puts in place. */
function traffic(corners: readonly number[], index: number[]): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new Float32BufferAttribute(corners, 3));
  g.setAttribute('start', new InstancedBufferAttribute(new Float32Array(CARS.flatMap((c) => [c.x, c.z, c.offset, c.rank])), 4));
  g.setAttribute('way', new InstancedBufferAttribute(new Float32Array(CARS.flatMap((c) => [c.dx, c.dz, c.length, c.speed])), 4));
  g.setAttribute('kind', new InstancedBufferAttribute(new Float32Array(CARS.map((c) => c.kind)), 1));
  g.instanceCount = CARS.length;
  return g;
}

/**
 * The body: seven panels over the top, then the flanks and the cabin's sides. A corner is
 * (point of the profile, side or 0 for the ground under it, panel): see `Vehicle`.
 */
function bodywork(): InstancedBufferGeometry {
  const corners: number[] = [];
  const index: number[] = [];
  const panel = (id: number, four: readonly (readonly [number, number])[]) => {
    const n = corners.length / 3;
    for (const [point, side] of four) corners.push(point, side, id);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  for (let k = 0; k < 7; k++) panel(k, [[k, -1], [k, 1], [k + 1, 1], [k + 1, -1]]);
  for (const s of [-1, 1]) {
    // Twice the side is that side at the height of the road: the wheels are painted there.
    for (const [a, b] of [[1, 2], [2, 5], [5, 6]]) panel(7, [[a, s * 2], [b, s * 2], [b, s], [a, s]]);
    panel(8, [[2, s], [5, s], [4, s], [3, s]]);
  }
  return traffic(corners, index);
}

const glslList = (type: string, rows: readonly (readonly number[])[]) =>
  `${type}[](${rows.map((r) => (r.length > 1 ? `${type}(${r.map((v) => v.toFixed(3)).join(', ')})` : r[0].toFixed(3))).join(', ')})`;
const VEHICLE = /* glsl */ `
  attribute vec4 start;
  attribute vec4 way;
  attribute float kind;
  uniform float traffic;
  const vec3 PROFILE[${VEHICLES.length * 8}] = ${glslList('vec3', VEHICLES.flatMap((v) => v.profile))};
  const vec3 WHEELS[${VEHICLES.length}] = ${glslList('vec3', VEHICLES.map((v) => [...v.axles, v.wheel]))};
  ${DRIVE}
`;

const CAR_PAINT = new ShaderMaterial({
  side: DoubleSide,
  uniforms: { ...cityUniforms(), driven: switches.driven, traffic: switches.traffic },
  vertexShader: /* glsl */ `
    varying vec3 vAt;
    varying vec3 vPart;
    varying float vDepth;
    flat varying float vPanel;
    flat varying vec2 vSeed; // chance, kind
    flat varying vec3 vWheels;
    flat varying vec4 vCabin; // of the windows: bottom, top, front and back of the roof
    flat varying vec2 vWindows; // and where they start and end along the car, at the bottom
    ${VEHICLE}
    void main() {
      int row = int(kind + 0.5) * 8;
      vec3 corner = PROFILE[row + int(position.x + 0.5)];
      vPart = vec3(corner.z * sign(position.y), abs(position.y) > 1.5 ? 0.0 : corner.y, corner.x);
      vPanel = position.z;
      vSeed = vec2(start.w, kind);
      vWheels = WHEELS[int(kind + 0.5)];
      vCabin = vec4(PROFILE[row + 2].y, PROFILE[row + 3].y, PROFILE[row + 3].x, PROFILE[row + 4].x);
      vWindows = vec2(PROFILE[row + 2].x, PROFILE[row + 5].x);
      vAt = drive(start, way, vPart);
      vec4 view = viewMatrix * vec4(vAt, 1.0);
      vDepth = -view.z;
      gl_Position = start.w < traffic ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vAt;
    varying vec3 vPart;
    varying float vDepth;
    flat varying float vPanel;
    flat varying vec2 vSeed;
    flat varying vec3 vWheels;
    flat varying vec4 vCabin;
    flat varying vec2 vWindows; // and where they start and end along the car, at the bottom
    ${CITY_LIGHT}
    float inside(float d, float soft) { return smoothstep(-soft, soft, d); }
    void main() {
      vec3 look = normalize(vAt - cameraPosition);
      vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt)));
      if (dot(n, look) > 0.0) n = -n;
      float h = hash(vec2(vSeed.x * 91.0, 4.0));
      bool bus = vSeed.y > 3.5;
      bool van = vSeed.y > 2.5 && !bus;
      vec3 paint = h < 0.26 ? vec3(0.02) : h < 0.5 ? vec3(0.42) : h < 0.72 ? vec3(0.13, 0.14, 0.155) : h < 0.82 ? vec3(0.24, 0.02, 0.015) : h < 0.92 ? vec3(0.02, 0.055, 0.17) : vec3(0.22, 0.19, 0.14);
      if (van) paint = h < 0.7 ? vec3(0.5) : paint;
      if (bus) paint = h < 0.5 ? vec3(0.30, 0.025, 0.02) : vec3(0.02, 0.13, 0.16);
      float x = abs(vPart.x);
      float y = vPart.y;
      float z = vPart.z;
      float soft = 0.004 + vDepth * 0.0009; // About a pixel, so that nothing drawn here crawls.
      float glass = 0.0;
      float rough = 0.0;
      vec3 glow = vec3(0.0);

      if (vPanel > 6.5 && vPanel < 7.5) {
        // The flank, down to the road. What is neither body nor wheel is air.
        float axle = abs(z - vWheels.x) < abs(z - vWheels.y) ? vWheels.x : vWheels.y;
        float r = length(vec2(z - axle, y - vWheels.z)) / vWheels.z;
        float sill = vWheels.z * 0.78;
        if (y < sill && r > 1.0) discard;
        // Bulged, not flat: that is what makes a line of light run along a car.
        n.y += mix(-0.45, 0.55, smoothstep(sill, vCabin.x, y));
        float doors = min(abs(z - vWindows.x + 0.12), min(abs(z - (vCabin.z + vCabin.w) * 0.5), abs(z - vCabin.w + 0.25)));
        if (!bus) paint *= 1.0 - 0.75 * (1.0 - inside(doors - 0.012, soft)) * inside(y - sill - 0.08, soft);
        paint = mix(vec3(0.012), paint, inside(y - sill - 0.07, soft));
        paint = mix(vec3(0.003), paint, inside(r - 1.17, soft * 3.0)); // the arch
        if (r < 1.0) {
          float spokes = 0.5 + 0.5 * cos(atan(y - vWheels.z, z - axle) * 5.0);
          paint = mix(vec3(0.22, 0.23, 0.24) * (0.35 + 0.65 * spokes), vec3(0.010), inside(r - 0.64, soft * 3.0));
          rough = 1.0;
        }
      } else if (vPanel > 7.5) {
        // Side windows, between their pillars.
        float t = (y - vCabin.x) / (vCabin.y - vCabin.x);
        float front = mix(vWindows.x, vCabin.z, t) - z;
        float tall = min(y - vCabin.x - 0.03, vCabin.y - 0.07 - y);
        if (bus) {
          float post = abs(fract(z / 1.45) - 0.5) * 1.45;
          glass = inside(min(min(y - 1.42, 2.42 - y), min(0.66 - post, 5.1 - abs(z))), soft);
          glow = vec3(1.0, 0.80, 0.52) * (0.35 + 0.35 * smoothstep(1.4, 2.4, y)) * glass * lamps;
        } else {
          float back = van ? z - vCabin.z + 0.75 : z - mix(vWindows.y, vCabin.w, t);
          float pillar = abs(z - (vCabin.z + vCabin.w) * 0.5) - 0.045;
          glass = inside(min(min(front - 0.10, back - 0.10), min(tall, van ? 1.0 : pillar)), soft);
        }
      } else if (vPanel > 1.5 && vPanel < 2.5 || vPanel > 3.5 && vPanel < 4.5) {
        // Windscreen and rear window. A van has none behind.
        float t = (y - vCabin.x) / (vCabin.y - vCabin.x);
        if (vPanel < 3.0 || !van) glass = inside(min(mix(0.84, 0.60, clamp(t, 0.0, 1.0)) * (bus ? 1.45 : 1.0) - x, min(t - 0.05, (bus ? 0.72 : 0.94) - t) * 0.5), soft);
        if (bus && t > 0.76 && t < 0.94 && x < 0.8) glow = vec3(1.0, 0.55, 0.10) * step(0.45, hash(floor(vec2(vPart.x * 14.0, y * 16.0)))) * lamps * 0.8;
      } else if (vPanel < 0.5) {
        paint = mix(paint, vec3(0.008), inside(min(0.52 - x, 0.5 * vCabin.x + 0.10 - y), soft)); // grille
        paint = mix(paint, vec3(0.5), inside(min(0.26 - x, 0.05 - abs(y - 0.40)), soft)); // plate
        glow = vec3(1.7, 1.6, 1.35) * inside(min(x - 0.50, y - 0.56), soft) * lamps;
      } else if (vPanel > 5.5) {
        paint = mix(paint, vec3(0.45, 0.38, 0.12), inside(min(0.26 - x, 0.05 - abs(y - 0.62)), soft));
        glow = vec3(1.2, 0.045, 0.02) * inside(min(x - 0.56, min(y - 0.66, 0.90 - y)), soft) * lamps;
      }

      n = normalize(n);
      paint = mix(paint, vec3(0.006), glass);
      vec3 light = fill * (0.45 + 0.55 * n.y) + sun * sunLight * max(dot(n, sunDir), 0.0) * 0.5
        + SODIUM * lamps * streetLights * (streetLight(vAt.xz) * 1.8 + 0.08) * (0.35 + 0.65 * max(n.y, 0.0)) + beams(vAt, n);
      float fresnel = (0.05 + 0.6 * pow(1.0 - max(dot(-look, n), 0.0), 4.0)) * (1.0 - rough);
      vec3 c = paint * light + skyIn(reflect(look, n)) * fresnel * (0.6 + 0.5 * glass) + glow;
      gl_FragColor = vec4(fogged(c, vAt, vDepth), 1.0);
      #include <colorspace_fragment>
    }
  `,
});

/** What a car does to the road: a shadow under it, and its headlights on the tarmac ahead. */
const THROW = 17; // m
const ROAD_LIGHT = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  // Light is added and shadow taken away in one go: `gl_FragColor.a` is only the shadow.
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -8,
  uniforms: { driven: switches.driven, traffic: switches.traffic, lamps: atmosphere.lamps, fogNear: atmosphere.fogNear, fogFar: atmosphere.fogFar },
  vertexShader: /* glsl */ `
    varying vec2 vOn;
    flat varying vec3 vSize; // half the width, front and back of the car
    varying float vDepth;
    ${VEHICLE}
    void main() {
      int row = int(kind + 0.5) * 8;
      vSize = vec3(PROFILE[row + 2].z, PROFILE[row].x, PROFILE[row + 7].x);
      vOn = vec2(position.x * 3.2, position.z > 0.5 ? vSize.y + ${THROW.toFixed(1)} : vSize.z - 0.8);
      vec4 view = viewMatrix * vec4(drive(start, way, vec3(vOn.x, 0.04, vOn.y)), 1.0);
      vDepth = -view.z;
      gl_Position = start.w < traffic ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform float lamps;
    uniform float fogNear;
    uniform float fogFar;
    varying vec2 vOn;
    flat varying vec3 vSize;
    varying float vDepth;
    void main() {
      float ahead = vOn.y - vSize.y;
      float side = abs(vOn.x) - vSize.x * 0.62;
      float beam = smoothstep(-0.3, 2.2, ahead) * smoothstep(${THROW.toFixed(1)}, 3.0, ahead);
      beam *= beam * exp(-max(side, 0.0) * max(side, 0.0) / (0.25 + 0.06 * max(ahead, 0.0)));
      float under = smoothstep(0.35, -0.25, abs(vOn.x) - vSize.x) * smoothstep(0.45, -0.3, max(ahead, vSize.z - vOn.y));
      float seen = 1.0 - smoothstep(fogNear, fogFar, vDepth);
      gl_FragColor = vec4(vec3(1.0, 0.90, 0.70) * 0.17 * beam * lamps * seen, 0.85 * under * seen);
      #include <colorspace_fragment>
    }
  `,
});

const WOODS = plant();
const FURNITURE = furnish();
const TRAFFIC = bodywork();
const UNDER_TRAFFIC = traffic([-1, 0, 0, 1, 0, 0, 1, 0, 1, -1, 0, 1], [0, 2, 1, 0, 3, 2]);
const MASONRY = weather(new MeshLambertMaterial({ vertexColors: true }), { scale: 1.6, stain: 0.6, ...STREET_GLOW });
/** Leaves pass light as well as catch it, so they are brighter than their paint. */
const FOLIAGE = weather(new MeshLambertMaterial({ color: new Color(2.4, 2.4, 2.4), vertexColors: true, map: paintTrees(), alphaTest: 0.4 }), {
  scale: 0.7, stain: 0.5, ...STREET_GLOW,
});

export function Streets() {
  useEffect(() => useGame.getState().markReady('terrain'), []);
  return (
    <>
      <Buildings />
      <mesh geometry={WOODS} material={FOLIAGE} frustumCulled={false} />
      <mesh geometry={FURNITURE} material={MASONRY} frustumCulled={false} />
      <mesh geometry={TRAFFIC} material={CAR_PAINT} frustumCulled={false} />
      <mesh geometry={UNDER_TRAFFIC} material={ROAD_LIGHT} frustumCulled={false} renderOrder={1} />
      <CityLights />
      <Terminals />
    </>
  );
}
