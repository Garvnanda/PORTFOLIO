import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ShaderMaterial, type Mesh } from 'three';
import { groundHeight, PAD } from '../sim/pad';
import { flight } from '../sim/state';

/**
 * The one shadow in the project, and the cue a hover is flown on: without it
 * there is no telling two metres up from ten. It tightens and darkens as the
 * skids come down. A real shadow caster would cost a second pass over the
 * airframe every frame; this is two triangles.
 */
const FADE_HEIGHT = 45; // m, above which there is nothing to see
const RADIUS = 5.2; // m on the ground, just inside the deck

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv * 2.0 - 1.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const FRAGMENT = /* glsl */ `
  uniform float strength;
  varying vec2 vUv;
  void main() {
    // Longer than it is wide, like the aircraft.
    float r = length(vUv * vec2(1.5, 1.0));
    gl_FragColor = vec4(0.0, 0.0, 0.0, strength * smoothstep(1.0, 0.15, r));
  }
`;
const strength = { value: 0 };
// Built here rather than as <shaderMaterial>: R3F copies each uniform it is handed, so
// a colour stays shared with `atmosphere` but a plain number freezes at its first value.
const MATERIAL = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
  vertexShader: VERTEX,
  fragmentShader: FRAGMENT,
  uniforms: { strength },
});

export function BlobShadow() {
  const mesh = useRef<Mesh>(null);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const surface = groundHeight(PAD, flight.pos.x, flight.pos.z);
    const t = Math.min(Math.max((flight.pos.y - surface) / FADE_HEIGHT, 0), 1);
    strength.value = 0.62 * (1 - t) * (1 - t);
    m.position.set(flight.pos.x, surface + 0.04, flight.pos.z);
    m.rotation.set(-Math.PI / 2, 0, flight.heading);
    m.scale.setScalar(RADIUS * (1 + t * 1.4));
  });

  return (
    <mesh ref={mesh} renderOrder={1} frustumCulled={false} material={MATERIAL}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}
