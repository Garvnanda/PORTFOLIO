import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, type WebGLRenderTarget } from 'three';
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
  const hour = useSettings((s) => TIMES.indexOf(s.time));
  const [maps, setMaps] = useState<readonly WebGLRenderTarget[]>([]);

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const dome = new SphereGeometry(10, 32, 24);
    const made = TIMES.map((time) => {
      const t = THEMES[time];
      const material = new ShaderMaterial({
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
    if (maps[hour]) scene.environment = maps[hour].texture;
  }, [maps, hour, scene]);

  return null;
}
