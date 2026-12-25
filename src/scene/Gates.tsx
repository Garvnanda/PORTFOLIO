import { useFrame } from '@react-three/fiber';
import { AddEquation, BufferAttribute, CustomBlending, CylinderGeometry, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, TorusGeometry, Vector4, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { damp } from '../sim/flightModel';
import { GATE_RADIUS, MOST_GATES, route } from '../sim/route';
import { useGame } from '../store/useGame';
import { atmosphere } from './atmosphere';
import { frameClock } from './frameClock';
import { switches } from './switches';

/**
 * The way to wherever it is bound for: a ring of light for each thing that is kept there, and
 * a beam standing on the pad, to be seen from the other end of town. One draw call.
 *
 * Both are only there while somebody is on the way. A pad seen from three hundred metres out
 * and thirty up is a grey line a few pixels high, whatever is painted on it.
 */
const TUBE = 0.27; // m
const BEAM = { radius: 1.5, height: 95 } as const; // m

/** Which of them each vertex is part of: a ring, or, last, the beam. */
function mark(g: BufferGeometry, which: number): BufferGeometry {
  g.deleteAttribute('uv');
  g.setAttribute('which', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(which), 1));
  return g;
}
const SHAPE = mergeGeometries([
  ...Array.from({ length: MOST_GATES }, (_, i) => mark(new TorusGeometry(GATE_RADIUS, TUBE, 4, 44), i)),
  mark(new CylinderGeometry(BEAM.radius * 1.7, BEAM.radius, BEAM.height, 20, 1, true).translate(0, BEAM.height / 2, 0), MOST_GATES),
]);

/** Where each is, and the way it faces. For the beam, how much of it there is. */
const at = Array.from({ length: MOST_GATES + 1 }, () => new Vector4());
/** Each ring: how lit it is, how far gone since it was flown through. */
const how = Array.from({ length: MOST_GATES }, () => new Vector4());

const MATERIAL = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  // Light where there is light, and paint where the sky is brighter than any lamp.
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
  uniforms: { at: { value: at }, how: { value: how }, clock: switches.clock, day: atmosphere.day, fogNear: atmosphere.fogNear, fogFar: atmosphere.fogFar },
  vertexShader: /* glsl */ `
    uniform vec4 at[${MOST_GATES + 1}];
    uniform vec4 how[${MOST_GATES}];
    uniform float clock;
    uniform float day;
    uniform float fogNear;
    uniform float fogFar;
    attribute float which;
    varying vec4 vLight;
    varying vec3 vNormal;
    varying vec3 vTo;
    varying float vBeam;
    void main() {
      int i = int(which + 0.5);
      vec4 to = at[i];
      vec3 p = position;
      vec3 n = normal;
      vBeam = step(${MOST_GATES}.0 - 0.5, which);
      if (vBeam < 0.5) {
        vec4 h = how[i];
        // Flown through, it opens and goes out.
        p.xy *= 1.0 + h.y * 0.55;
        float c = cos(to.w);
        float s = sin(to.w);
        p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
        n = vec3(n.x * c + n.z * s, n.y, n.z * c - n.x * s);
        float pulse = 0.8 + 0.2 * sin(clock * 5.0);
        vec3 lamp = mix(vec3(1.0, 0.56, 0.02) * mix(0.5, mix(1.5, 1.0, day) * pulse, h.x), vec3(1.2, 1.15, 1.05), min(h.y * 3.0, 1.0));
        float there = h.z * (1.0 - h.y);
        vLight = vec4(lamp * there, there);
      } else {
        float up = p.y / ${BEAM.height.toFixed(1)};
        // It shows the way there. Close enough to see the H, it would only be standing in front of it.
        float near = smoothstep(24.0, 85.0, distance(cameraPosition.xz, to.xz));
        float seen = to.w * near * pow(max(1.0 - up, 0.0), 1.5) * (0.85 + 0.15 * sin(clock * 2.0 - up * 9.0));
        vLight = vec4(vec3(1.0, 0.56, 0.06) * seen * mix(0.62, 0.8, day), seen * mix(0.12, 0.9, day));
      }
      // Never thinner than a finger held at arm's length, however far off.
      if (vBeam > 0.5) p.xz *= max(1.0, distance(cameraPosition.xz, to.xz) * 0.0045);
      p += to.xyz;
      vec4 view = viewMatrix * vec4(p, 1.0);
      // Lamps carry further through haze than what they stand on.
      vLight *= 1.0 - smoothstep(fogNear * 1.6, fogFar * 1.6, -view.z);
      vNormal = n;
      vTo = cameraPosition - p;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragmentShader: /* glsl */ `
    varying vec4 vLight;
    varying vec3 vNormal;
    varying vec3 vTo;
    varying float vBeam;
    void main() {
      // The beam is thickest through its middle and has no edge.
      float facing = abs(dot(normalize(vNormal), normalize(vTo)));
      // A ring is a tube: brightest down its middle, and close by you can see past it.
      float tube = (0.45 + 0.55 * facing) * smoothstep(1.0, 16.0, length(vTo));
      gl_FragColor = vLight * mix(tube, facing * facing, vBeam);
    }
  `,
});

const GONE = 1.6; // 1/s
const LIGHT_K = 5; // 1/s

export function Gates() {
  useFrame(() => {
    const dt = frameClock.delta;
    const flying = useGame.getState().phase === 'flying';
    for (let i = 0; i < MOST_GATES; i++) {
      const g = route.gates[i];
      const h = how[i];
      const there = flying && i < route.count;
      if (there) at[i].set(g.x, g.y, g.z, Math.atan2(g.sin, g.cos));
      h.x = there ? damp(h.x, i === route.next ? 1 : 0, LIGHT_K, dt) : 0;
      h.y = !there ? 0 : g.caught ? Math.min(h.y + GONE * dt, 1) : 0;
      // The ones that were missed go out as well.
      h.z = there ? damp(h.z, g.caught || i >= route.next ? 1 : 0.12, LIGHT_K, dt) : 0;
    }
    const beam = at[MOST_GATES];
    const to = route.course;
    if (flying && to !== null) beam.set(to.x, to.elevation, to.z, beam.w);
    beam.w = damp(beam.w, flying && to !== null ? 1 : 0, 2.5, dt);
  });
  return <mesh geometry={SHAPE} material={MATERIAL} frustumCulled={false} renderOrder={2} />;
}
