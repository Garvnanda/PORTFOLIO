import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, ShaderMaterial } from 'three';
import { DECK, DECK_RADIUS, PAD_RADIUS, PADS } from '../sim/pad';
import { atmosphere } from './atmosphere';
import {
  AVENUE, AVENUE_HALF, bridgeRise, BRIDGES, CARS, CITY, FROM, LAMP_COUNT, LAMP_EVERY, LAMP_RADIUS, PYLONS, QUAY, STREET, STREET_HALF, TO, VEHICLES,
} from './city';
import { DRIVE } from './glsl';
import { hash } from './meshKit';
import { switches } from './switches';

/**
 * Every light source you can see, as one draw call of additive sprites. Each belongs to a
 * circuit, which is what the switches in the cockpit turn off.
 */
const PERIMETER = 24;
const AIMING = 12;

const CIRCUITS = ['deckLights', 'compound', 'streetLights', 'bridgeLights', 'distantLights', 'beacons', 'traffic'] as const;
type Circuit = (typeof CIRCUITS)[number];

const VERTEX = /* glsl */ `
  uniform float lamps;
  uniform float fogNear;
  uniform float fogFar;
  uniform float clock;
  ${CIRCUITS.map((c) => `uniform float ${c};`).join('\n')}
  attribute vec3 color;
  attribute float size;
  attribute float circuit;
  attribute vec4 start;
  attribute vec4 way;
  varying vec3 vColor;
  ${DRIVE}
  void main() {
    float on = ${CIRCUITS.map((c, i) => (i < CIRCUITS.length - 1 ? `circuit < ${i}.5 ? ${c} : ` : 'step(start.w, traffic)')).join('')};
    vec3 at = position;
    if (way.z > 0.0) {
      // position.z is how far along the car the lamp is; position.x which side of it.
      at = drive(start, way, position);
      // Lamps point somewhere: from behind you see no headlight.
      on *= smoothstep(-0.15, 0.55, dot(normalize(cameraPosition.xz - at.xz), way.xy * sign(position.z)));
    }
    if (circuit > 4.5 && circuit < 5.5) on *= 0.15 + 0.85 * pow(0.5 + 0.5 * sin(clock * 2.6 + position.x), 3.0);
    vec4 view = viewMatrix * vec4(at, 1.0);
    float depth = -view.z;
    // Lights carry further through haze than the ground they stand on.
    float seen = 1.0 - smoothstep(fogNear * 1.4, fogFar * 1.4, depth);
    vColor = color * lamps * seen * on;
    gl_Position = projectionMatrix * view;
    // projectionMatrix[1][1] folds the FOV in; the floor keeps far ones a point.
    float px = size * projectionMatrix[1][1] * 500.0 / max(depth, 1.0);
    // Below a pixel or two it dims instead of shrinking, or a distant street is a white bar.
    vColor *= clamp(px / 1.6, 0.25, 1.0);
    gl_PointSize = on < 0.01 ? 0.0 : clamp(px, 1.6, 80.0);
  }
`;
const FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(max(1.0 - r, 0.0), 2.5);
    gl_FragColor = vec4(vColor * (glow + step(r, 0.2)), 1.0);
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
  uniforms: {
    lamps: atmosphere.lamps, fogNear: atmosphere.fogNear, fogFar: atmosphere.fogFar, clock: switches.clock, driven: switches.driven,
    ...Object.fromEntries(CIRCUITS.map((c) => [c, switches[c]])),
  },
});

const GREEN = new Color('#3dff9a');
const WHITE = new Color('#fff4dc');
const WARM = new Color('#ffc983');
const SODIUM = new Color('#ff9d4a');
const PALE = new Color('#dfe8ff');
const RED = new Color('#ff1c10');

function buildLights(): BufferGeometry {
  const position: number[] = [];
  const color: number[] = [];
  const size: number[] = [];
  const circuit: number[] = [];
  const start: number[] = [];
  const way: number[] = [];
  const add = (on: Circuit, x: number, y: number, z: number, c: Color, s: number, k = 1) => {
    position.push(x, y, z);
    color.push(c.r * k, c.g * k, c.b * k);
    size.push(s);
    circuit.push(CIRCUITS.indexOf(on));
    if (on !== 'traffic') {
      start.push(0, 0, 0, 0);
      way.push(0, 0, 0, 0);
    }
  };

  for (const p of PADS) {
    for (let i = 0; i < PERIMETER; i++) {
      const a = (i / PERIMETER) * Math.PI * 2;
      add('deckLights', p.x + Math.sin(a) * DECK_RADIUS, p.elevation + 0.12, p.z + Math.cos(a) * DECK_RADIUS, GREEN, 0.95);
    }
    // Set into the paint of the ring round the H.
    for (let i = 0; i < AIMING; i++) {
      const a = ((i + 0.5) / AIMING) * Math.PI * 2;
      add('deckLights', p.x + Math.sin(a) * PAD_RADIUS, p.elevation + 0.05, p.z + Math.cos(a) * PAD_RADIUS, WARM, 0.5, 0.8);
    }
    for (let i = 0; i < LAMP_COUNT; i++) {
      const a = (i / LAMP_COUNT) * Math.PI * 2;
      add('compound', p.x + Math.sin(a) * LAMP_RADIUS, p.elevation - DECK + 3.4, p.z + Math.cos(a) * LAMP_RADIUS, WARM, 1.7);
    }
  }

  // Street lamps stand where the ground shader has already drawn the light they cast.
  for (const side of [-1, 1]) {
    for (let column = 0; column < 7; column++) {
      for (const kerb of [-1, 1]) {
        const x = side * (QUAY + column * AVENUE + kerb * (AVENUE_HALF - 0.9));
        for (let k = FROM * 3; k < TO * 3; k++) add('streetLights', x, 7.8, (k + 0.5) * LAMP_EVERY, SODIUM, 1.5, column < 2 ? 0.9 : 0.6);
      }
    }
    for (let street = FROM; street <= TO; street++) {
      for (let k = 1; k < 22; k++) {
        const kerb = k % 2 ? 1 : -1;
        add('streetLights', side * (QUAY + (k + 0.5) * LAMP_EVERY), 7, street * STREET + kerb * (STREET_HALF + 0.6), SODIUM, 1.3, 0.5);
      }
    }
  }
  for (const [n, z] of BRIDGES.entries()) {
    for (let x = -72; x <= 72; x += 16) for (const s of [-1, 1]) add('bridgeLights', x, bridgeRise(x) + 7, z + s * 8, WARM, 1.5);
    // Lamps on the piers, for the boats.
    for (const x of PYLONS) add('bridgeLights', x, 0, z - 13, RED, 0.9);
    if (n === 0) for (const x of PYLONS) add('beacons', x, 48, z, RED, 2.6);
  }
  for (const b of CITY.beacons) add('beacons', b.x, b.y, b.z, RED, 3);

  // Beyond the last building: streets seen end on, and then only where the towns are.
  for (let i = 0; i < 2600; i++) {
    const a = hash(i * 1.7) * Math.PI * 2;
    const range = 900 + 4600 * hash(i * 2.9) ** 1.6;
    let [x, z] = [Math.sin(a) * range, ((FROM + TO) / 2) * STREET + Math.cos(a) * range];
    if (Math.abs(x) < 110 || (Math.abs(x) < 830 && z < TO * STREET && z > FROM * STREET)) continue;
    if (i % 2) x = Math.sign(x) * (QUAY + Math.round((Math.abs(x) - QUAY) / AVENUE) * AVENUE);
    else z = Math.round(z / STREET) * STREET;
    add('distantLights', x, 5 + hash(i * 5.3) * 7, z, hash(i * 6.1) > 0.22 ? SODIUM : PALE, 1.6 + hash(i * 7.7), 0.65);
  }

  for (const c of CARS) {
    const { profile } = VEHICLES[c.kind];
    const [front, rear] = [profile[1], profile[6]];
    for (const side of [-1, 1]) {
      add('traffic', side * (front[2] - 0.2), front[1] - 0.08, front[0] + 0.1, WHITE, 0.85, 0.9);
      add('traffic', side * (rear[2] - 0.16), rear[1] - 0.14, rear[0] - 0.1, RED, 0.5, 0.8);
      for (let i = 0; i < 2; i++) {
        start.push(c.x, c.z, c.offset, c.rank);
        way.push(c.dx, c.dz, c.length, c.speed);
      }
    }
  }

  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('color', new Float32BufferAttribute(color, 3));
  g.setAttribute('size', new Float32BufferAttribute(size, 1));
  g.setAttribute('circuit', new Float32BufferAttribute(circuit, 1));
  g.setAttribute('start', new Float32BufferAttribute(start, 4));
  g.setAttribute('way', new Float32BufferAttribute(way, 4));
  return g;
}

const LIGHTS = buildLights();

export function CityLights() {
  return <points geometry={LIGHTS} frustumCulled={false} renderOrder={2} material={MATERIAL} />;
}
