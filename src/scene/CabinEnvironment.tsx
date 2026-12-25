import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, type WebGLRenderTarget } from 'three';
import { useGame } from '../store/useGame';
import { TIMES, useSettings } from '../store/useSettings';
import { THEMES } from './themes';

/**
 * What the aircraft's paint and panels reflect: the sky of the hour over the city, with a
 * skyline between the two. Metal is whatever is around it; round it a plain gradient, and
 * it looks like plastic.
 *
 * All of them are made at start-up. They are the same size, so turning day into night swaps a texture
 * and recompiles nothing.
 */
export function CabinEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const time = useSettings((s) => TIMES.indexOf(s.time));
  const inside = useGame((s) => s.phase === 'boot');
  const which = inside ? TIMES.length : time;
  const [maps, setMaps] = useState<readonly WebGLRenderTarget[]>([]);

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const dome = new SphereGeometry(10, 32, 24);
    const made = [...TIMES, 'studio' as const].map((time) => {
      const t = THEMES[time === 'studio' ? 'day' : time];
      const material = new ShaderMaterial({
        defines: time === 'studio' ? { STUDIO: '' } : {},
        side: BackSide,
        uniforms: {
          horizon: { value: t.horizon },
          zenith: { value: t.zenith },
          sun: { value: t.sun },
          halo: { value: t.halo },
          lamps: { value: t.lamps },
          day: { value: t.day },
          sunDir: { value: new Vector3(t.sunX, t.sunY, t.sunZ).normalize() },
        },
        vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          uniform vec3 horizon, zenith, sun, sunDir;
          uniform float halo;
          uniform float lamps;
          uniform float day;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            #ifdef STUDIO
              // What a photographer puts round a car: a ceiling of light, a strip down either side, and dark between.
              vec3 room = vec3(0.10 + 0.10 * smoothstep(-0.4, 0.6, d.y));
              room += 3.2 * smoothstep(0.62, 0.72, d.y) * smoothstep(0.80, 0.70, abs(d.x));
              room += 2.4 * smoothstep(0.10, 0.04, abs(d.x + 0.80)) * smoothstep(0.62, 0.5, abs(d.y - 0.05)) * step(0.0, d.z + 0.4);
              room += 1.5 * smoothstep(0.10, 0.04, abs(d.x - 0.86)) * smoothstep(0.55, 0.4, abs(d.y));
              gl_FragColor = vec4(room, 1.0);
              return;
            #endif
            vec3 col = mix(horizon * 1.5, zenith, smoothstep(0.0, 0.6, d.y));
            col += mix(sun, vec3(1.0), 0.4) * halo * (0.25 * pow(max(dot(d, sunDir), 0.0), 6.0) + 2.0 * pow(max(dot(d, sunDir), 0.0), 120.0));
            float turn = atan(d.x, d.z);
            float roofs = 0.05 + 0.09 * max(sin(turn * 3.0 + 1.0), 0.0) * (0.6 + 0.4 * step(0.0, sin(turn * 23.0)));
            // Streets and windows: a band of light under the skyline that thins toward your feet.
            float streets = 0.5 + 0.5 * sin(turn * 17.0) * sin(d.y * 60.0);
            vec3 city = horizon * mix(0.10, 0.38, day) + vec3(1.0, 0.62, 0.30) * lamps * (1.1 * streets * exp(-abs(d.y) * 9.0) + 0.05);
            col = mix(city, col, smoothstep(roofs - 0.03, roofs + 0.03, d.y));
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      });
      const world = new Scene();
      world.add(new Mesh(dome, material));
      const target = pmrem.fromScene(world, 0.015);
      material.dispose();
      return target;
    });
    dome.dispose();
    pmrem.dispose();
    setMaps(made);
    return () => {
      scene.environment = null;
      for (const target of made) target.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    if (maps[which]) scene.environment = maps[which].texture;
  }, [maps, which, scene]);

  return null;
}
