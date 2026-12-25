import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, ShaderMaterial, WebGLRenderTarget,
  type BufferGeometry, type WebGLRenderer,
} from 'three';
import { groundHeight } from '../sim/site';
import { flight } from '../sim/state';
import { ROTOR } from './aircraft';

/**
 * The aircraft's shadow, and the cue a hover is flown on: without it there is no telling two
 * metres up from ten. It sharpens and darkens as the skids come down.
 *
 * A shadow caster would draw the airframe a second time every frame. The outline from above
 * never changes, so it is drawn once, at start-up; from then on this is two triangles, and
 * the blur of a high hover is one of the smaller copies of the picture.
 */
const FADE_HEIGHT = 45; // m, above which there is nothing to see
const HALF = 7.2; // m, half the side of the square drawn from above
const AFT = 2.2; // m from the mast to the middle of that square: the tail is the longer end
const SIZE = 256; // px
const SHARPEST = 1.2; // mip, on the ground. The light comes from all over the sky.
const SOFTEST = 5.5;

const OUTLINE = new WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });

/** Called with the airframe as soon as there is one. */
export function castOutline(gl: WebGLRenderer, parts: readonly BufferGeometry[]): void {
  const above = new OrthographicCamera(-HALF, HALF, HALF, -HALF, 0, 20);
  above.position.set(0, 10, AFT);
  above.rotation.x = -Math.PI / 2;
  const white = new MeshBasicMaterial({ color: '#ffffff', depthTest: false });
  const scene = new Scene();
  for (const g of parts) scene.add(new Mesh(g, white));
  gl.setRenderTarget(OUTLINE);
  gl.render(scene, above);
  gl.setRenderTarget(null);
  white.dispose();
}

const strength = { value: 0 };
const blur = { value: SHARPEST };
const turning = { value: 0 };
// Built here rather than as <shaderMaterial>: R3F copies each uniform it is handed, so
// a colour stays shared with `atmosphere` but a plain number freezes at its first value.
const MATERIAL = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
  uniforms: { strength, blur, turning, outline: { value: OUTLINE.texture } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D outline;
    uniform float strength;
    uniform float blur;
    uniform float turning;
    varying vec2 vUv;
    void main() {
      float body = textureLod(outline, vUv, blur).r;
      // Round it, the soft dark of something large close overhead, and the rotor's flicker.
      float under = textureLod(outline, vUv, blur + 2.6).r;
      vec2 mast = (vUv - vec2(0.5, 0.5 + ${(AFT / HALF / 2).toFixed(4)})) * ${(HALF * 2).toFixed(2)};
      float disc = (1.0 - smoothstep(${(ROTOR.radius - 0.8).toFixed(2)}, ${(ROTOR.radius + 0.5).toFixed(2)}, length(mast))) * 0.16 * turning;
      vec2 edge = smoothstep(vec2(0.0), vec2(0.06), min(vUv, 1.0 - vUv));
      gl_FragColor = vec4(0.0, 0.0, 0.0, strength * edge.x * edge.y * (1.0 - (1.0 - body * 0.75) * (1.0 - under * 0.6) * (1.0 - disc)));
    }
  `,
});

export function BlobShadow() {
  const mesh = useRef<Mesh>(null);

  useFrame(() => {
    const m = mesh.current;
    if (!m) return;
    const surface = groundHeight(flight.pos.x, flight.pos.z);
    const t = Math.min(Math.max((flight.pos.y - surface) / FADE_HEIGHT, 0), 1);
    strength.value = 0.94 * (1 - t) * (1 - t);
    blur.value = SHARPEST + (SOFTEST - SHARPEST) * Math.sqrt(t);
    turning.value = flight.rotor;
    m.position.set(flight.pos.x, surface + 0.04, flight.pos.z);
    m.rotation.y = flight.heading + Math.PI; // the airframe's nose is its own -Z
  });

  return (
    <mesh ref={mesh} renderOrder={1} frustumCulled={false} material={MATERIAL}>
      <planeGeometry args={[HALF * 2, HALF * 2]} onUpdate={layFlat} />
    </mesh>
  );
}

/** On its back, and shifted aft like the picture on it. */
function layFlat(g: BufferGeometry): void {
  if (g.userData.flat) return;
  g.rotateX(-Math.PI / 2).translate(0, 0, AFT);
  g.userData.flat = true;
}
