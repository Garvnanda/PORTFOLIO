import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import {
  AdditiveBlending, BufferGeometry, CircleGeometry, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, ShaderMaterial, TextureLoader,
  type Group, type Mesh,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { flight } from '../sim/state';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { CABIN_LIGHTS, cabinLight, dress, FAN, lacquer, PAINTS, MATERIALS, MODEL_URL, PARTS, ROTOR, TEXTURE_URLS, unpack } from './aircraft';
import { atmosphere } from './atmosphere';
import { castOutline } from './BlobShadow';
import { Cockpit } from './Cockpit';
import { frameClock } from './frameClock';
import { Levers } from './Levers';
import { switches } from './switches';

/**
 * How fast they are seen to go round. A real one does 41 rad/s, which is 33 degrees between two
 * pictures: the eye makes that into blades jumping about, and there was a blurred disc in their
 * place for it. The owner wants to see blades. At this rate the next picture has each of them
 * well short of where the one in front of it was, down to 30 fps, and so they go round.
 */
const MAIN_RATE = 16; // rad/s
const FAN_RATE = 9; // rad/s, with ten blades to be told apart and not four
const FAN_RADIUS = 0.66; // m
const COLOUR_K = 6; // 1/s, a lamp or a coat of paint changing

/** 0..1, how long the blur behind a blade is. */
const blur = { value: 0 };

const BLADE_PAINT = new MeshStandardMaterial({ color: '#2a2d31', roughness: 0.45, metalness: 0.6 });
BLADE_PAINT.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vOut;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOut = length(position.xz);');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vOut;')
    .replace('#include <color_fragment>', `
      // Yellow tips, as on the real thing: they are there to be seen when it turns.
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.36, 0.04), smoothstep(5.60, 5.62, vOut));`);
};

/**
 * Tinted glass seen from outside: the shallower the angle, the more sky and the less cabin.
 * Outside faces only. From the seat it is invisible, yet blending it costs a millisecond.
 */
const GLAZING = new MeshStandardMaterial({ color: '#0b0f12', roughness: 0.06, metalness: 0.1, transparent: true, depthWrite: false, envMapIntensity: 1.6 });
GLAZING.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `float edge = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);
     diffuseColor.a = mix(0.30, 0.95, edge);
     outgoingLight += reflectedLight.indirectSpecular * (0.6 + 4.0 * edge);
     #include <opaque_fragment>`,
  );
};

/**
 * What a blade leaves behind it on film. It turns with the blades, and so has only to know where
 * the first of them is.
 *
 * @param turn which way round they go, seen from the front of the disc.
 * @param long rad, at full speed.
 */
const smearMaterial = (blades: number, turn: 1 | -1, long: number, dark: number) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { first: { value: 0 }, blur, lamps: atmosphere.lamps, horizon: atmosphere.horizon },
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float first;
      uniform float blur;
      uniform float lamps;
      uniform vec3 horizon;
      varying vec2 vAt;
      void main() {
        float r = length(vAt);
        float behind = mod(${turn.toFixed(1)} * (first - atan(vAt.y, vAt.x)), ${((Math.PI * 2) / blades).toFixed(5)});
        float left = max(1.0 - behind / (${long.toFixed(2)} * blur + 0.001), 0.0);
        float tip = smoothstep(0.945, 0.95, r);
        // A blade is the same width all the way out, so its smear is thinner there.
        float a = ${dark.toFixed(2)} * left * left * mix(1.3, 0.8, r) * smoothstep(0.08, 0.16, r) * smoothstep(1.0, 0.992, r);
        gl_FragColor = vec4(mix(horizon * 0.22, vec3(0.6, 0.4, 0.1) * (1.0 - 0.85 * lamps), tip), a);
        #include <colorspace_fragment>
      }
    `,
  });
const DISC = new CircleGeometry(ROTOR.radius, 64).rotateX(-Math.PI / 2);
const FAN_DISC = new CircleGeometry(FAN_RADIUS, 32).rotateY(Math.PI / 2);
const SMEAR = smearMaterial(4, -1, 0.7, 0.42);
const FAN_SMEAR = smearMaterial(10, 1, 0.4, 0.5);

/** The one that reaches farthest out, as an angle on the disc above. */
function firstBlade(g: BufferGeometry, angle: (x: number, y: number, z: number) => number): number {
  const at = g.getAttribute('position');
  let far = 0;
  let found = 0;
  for (let i = 0; i < at.count; i++) {
    const out = at.getX(i) ** 2 + at.getY(i) ** 2 + at.getZ(i) ** 2;
    if (out <= far) continue;
    far = out;
    found = angle(at.getX(i), at.getY(i), at.getZ(i));
  }
  return found;
}

/**
 * Navigation lights: red on the left, green on the right, white aft, two beacons that
 * flash, a strobe, and the two lamps under the nose.
 */
const LIGHTS = [
  ['navLeft', [-1.67, 2.62, 5.0], [1, 0.05, 0.03], 0.55],
  ['navRight', [1.67, 2.62, 5.0], [0.05, 1, 0.35], 0.55],
  ['navTail', [0, 4.42, 8.35], [1, 0.95, 0.85], 0.3],
  ['beaconTop', [0, 4.6, 7.7], [1, 0.08, 0.04], 1.2],
  ['beaconBelly', [0, 0.6, -0.4], [1, 0.08, 0.04], 1.2],
  ['strobe', [0, 0.62, 0.6], [1, 1, 1], 1.2],
  ['landing', [0.25, 0.66, -2.2], [1, 0.95, 0.82], 1.0],
  ['search', [-0.25, 0.62, -1.9], [0.86, 0.94, 1], 1.3],
] as const;
const NAV = new BufferGeometry();
NAV.setAttribute('position', new Float32BufferAttribute(LIGHTS.flatMap((l) => [...l[1]]), 3));
NAV.setAttribute('color', new Float32BufferAttribute(LIGHTS.flatMap((l) => [...l[2]]), 3));
NAV.setAttribute('kind', new Float32BufferAttribute(LIGHTS.flatMap((l, i) => [i, l[3]]), 2));
const NAV_LIGHTS = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: AdditiveBlending,
  uniforms: { clock: switches.clock, flashed: switches.flashed, ...Object.fromEntries(LIGHTS.map(([name]) => [name, switches[name]])) },
  vertexShader: /* glsl */ `
    uniform float clock;
    uniform float flashed;
    ${LIGHTS.map(([name]) => `uniform float ${name};`).join('\n')}
    attribute vec3 color;
    attribute vec2 kind;
    varying vec3 vColor;
    void main() {
      float on = ${LIGHTS.map(([name], i) => (i < LIGHTS.length - 1 ? `kind.x < ${i}.5 ? ${name} : ` : name)).join('')};
      // Beacons swell and fade; the strobe is two sharp flashes.
      if (kind.x > 2.5 && kind.x < 4.5) on *= 1.6 * exp(-7.0 * fract(clock * 0.8 + kind.x * 0.5));
      if (kind.x > 4.5 && kind.x < 5.5) on *= 2.5 * (step(fract(flashed * 0.75), 0.03) + step(abs(fract(flashed * 0.75) - 0.12), 0.015));
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      vColor = color * on * 0.85;
      gl_Position = projectionMatrix * view;
      gl_PointSize = on < 0.01 ? 0.0 : clamp(kind.y * projectionMatrix[1][1] * 450.0 / max(-view.z, 1.0), 2.0, 160.0);
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec3 vColor;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      gl_FragColor = vec4(vColor * (pow(max(1.0 - r, 0.0), 3.0) + step(r, 0.12)), 1.0);
    }
  `,
});

const SHELL = PARTS.filter((part) => part !== 'controls');

useLoader.preload(GLTFLoader, MODEL_URL);
useLoader.preload(TextureLoader, TEXTURE_URLS);

export function Helicopter() {
  const gltf = useLoader(GLTFLoader, MODEL_URL);
  const textures = useLoader(TextureLoader, TEXTURE_URLS);
  const geometry = useMemo(() => {
    dress(textures);
    return unpack(gltf.scene);
  }, [gltf, textures]);
  const inside = useGame((s) => s.phase === 'boot');
  const outside = useGame((s) => s.view === 'third' || s.view === 'stand');
  const fanBlades = useMemo(() => {
    const fan = geometry.fan.clone().translate(-FAN.x, -FAN.y, -FAN.z);
    SMEAR.uniforms.first.value = firstBlade(geometry.rotor, (x, _, z) => Math.atan2(-z, x));
    FAN_SMEAR.uniforms.first.value = firstBlade(fan, (_, y, z) => Math.atan2(y, -z));
    return fan;
  }, [geometry]);
  const blades = useRef<Mesh>(null);
  const smear = useRef<Mesh>(null);
  const fan = useRef<Mesh>(null);

  const gl = useThree((s) => s.gl);
  const whole = useRef<Group>(null);

  useEffect(() => {
    castOutline(gl, [geometry.outer, geometry.back, geometry.glass]);
    useGame.getState().markReady('airframe');
  }, [gl, geometry]);

  useFrame(() => {
    const dt = frameClock.delta;
    if (whole.current) {
      const at = whole.current.matrixWorld;
      atmosphere.beamAt.value.set(0, 0.6, -2.2).applyMatrix4(at);
      atmosphere.landingDir.value.set(0, -0.42, -1).transformDirection(at);
      const down = switches.searchPan.value;
      const across = switches.searchTurn.value;
      atmosphere.searchDir.value.set(Math.sin(across) * Math.cos(down), -Math.sin(down), -Math.cos(across) * Math.cos(down)).transformDirection(at);
    }
    const { choice } = useCockpit.getState();
    const k = 1 - Math.exp(-dt * COLOUR_K);
    cabinLight.value.lerp(CABIN_LIGHTS[choice.cabin], k);
    lacquer.value.lerp(PAINTS[choice.paint], k);
    blur.value = Math.min(flight.rotor, 1);
    if (smear.current) smear.current.visible = flight.rotor > 0;
    if (blades.current) blades.current.rotation.y -= MAIN_RATE * flight.rotor * dt;
    if (fan.current) fan.current.rotation.x += FAN_RATE * flight.rotor * dt;
  });

  // Aircraft first: whatever it covers then fails the depth test before it is shaded.
  return (
    <group ref={whole}>
      {/* Each view leaves out what it cannot see: the tail from the seat, the buttons from outside. */}
      <Cockpit geometry={geometry.controls} visible={!outside} />
      <Levers geometry={geometry.levers} visible={!outside} />
      {SHELL.map((part) => (
        <mesh
          key={part}
          name={part}
          geometry={geometry[part]}
          material={MATERIALS[part]}
          renderOrder={part === 'outer' || part === 'back' ? -1 : -2}
          frustumCulled={false}
          visible={part !== 'back' || outside}
        />
      ))}
      <mesh geometry={geometry.glass} material={GLAZING} renderOrder={4} />
      <mesh ref={blades} geometry={geometry.rotor} material={BLADE_PAINT}>
        <mesh ref={smear} geometry={DISC} material={SMEAR} position={[0, ROTOR.y, 0]} renderOrder={3} />
      </mesh>
      {/* Not in the studio, where the light is somebody else's job. */}
      <points geometry={NAV} material={NAV_LIGHTS} renderOrder={3} visible={!inside} />
      <group position={[FAN.x, FAN.y, FAN.z]} visible={outside}>
        <mesh ref={fan} material={BLADE_PAINT} geometry={fanBlades}>
          <mesh geometry={FAN_DISC} material={FAN_SMEAR} renderOrder={3} />
        </mesh>
      </group>
    </group>
  );
}
