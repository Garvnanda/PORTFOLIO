import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Float32BufferAttribute, ShaderMaterial, type LineSegments } from 'three';
import { atmosphere } from './atmosphere';
import { hash } from './meshKit';
import { switches } from './switches';

/**
 * Rain: one draw call of short lines in a box round the camera. The box goes with it, but the
 * drops do not: one that leaves on one side comes back in on the other, so flying through it
 * looks like flying through it, and nothing is computed outside the vertex shader.
 */
const DROPS = 1700;
const BOX = 46; // m
const FALL = 9; // m/s
const CLEAR = 4; // m round the eye. Anything nearer would be falling inside the cabin.

function drops(): BufferGeometry {
  const at: number[] = [];
  const end: number[] = [];
  for (let i = 0; i < DROPS; i++) {
    for (const e of [0, 1]) {
      at.push(hash(i * 1.31), hash(i * 2.17), hash(i * 3.73));
      end.push(e);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(at, 3));
  g.setAttribute('end', new Float32BufferAttribute(end, 1));
  return g;
}

const GEOMETRY = drops();
const MATERIAL = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { rain: atmosphere.rain, clock: switches.clock, horizon: atmosphere.horizon, lamps: atmosphere.lamps },
  vertexShader: /* glsl */ `
    attribute float end;
    uniform float rain;
    uniform float clock;
    varying float vSeen;
    void main() {
      vec3 fall = vec3(1.1, -${FALL.toFixed(1)}, 0.6);
      // A whole number of boxes an hour, so that the clock starting again is not seen.
      vec3 p = mod(position * ${BOX.toFixed(1)} + fall * clock - cameraPosition, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
      float away = length(p);
      p -= fall * 0.055 * end;
      vSeen = smoothstep(${CLEAR.toFixed(1)}, ${(CLEAR + 1.5).toFixed(1)}, away) * smoothstep(${(BOX / 2).toFixed(1)}, 9.0, away) * rain * (1.0 - end * 0.8);
      gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 horizon;
    uniform float lamps;
    varying float vSeen;
    void main() {
      gl_FragColor = vec4(horizon * 1.6 + 0.05 + 0.06 * lamps, 0.42 * vSeen);
      #include <colorspace_fragment>
    }
  `,
});

export function Rain() {
  const lines = useRef<LineSegments>(null);
  useFrame(() => {
    if (lines.current) lines.current.visible = atmosphere.rain.value > 0.01;
  });
  return <lineSegments ref={lines} geometry={GEOMETRY} material={MATERIAL} frustumCulled={false} renderOrder={3} />;
}
