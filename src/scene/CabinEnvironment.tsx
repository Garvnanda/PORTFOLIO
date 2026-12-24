import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, type WebGLRenderTarget } from 'three';
import { useGame } from '../store/useGame';
import { THEMES } from './themes';

/**
 * What the aircraft's paint and panels reflect: each pad's own sky, over dark ground.
 *
 * All four are made at start-up. They are the same size, so changing pad swaps a texture
 * and recompiles nothing.
 */
export function CabinEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const pad = useGame((s) => s.pad);
  const [maps, setMaps] = useState<readonly WebGLRenderTarget[]>([]);

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const dome = new SphereGeometry(10, 32, 24);
    const made = THEMES.map((t) => {
      const material = new ShaderMaterial({
        side: BackSide,
        uniforms: {
          horizon: { value: t.horizon },
          zenith: { value: t.zenith },
          sun: { value: t.sun },
          halo: { value: t.halo },
          sunDir: { value: new Vector3(t.sunX, t.sunY, t.sunZ).normalize() },
        },
        vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */ `
          uniform vec3 horizon, zenith, sun, sunDir;
          uniform float halo;
          varying vec3 vDir;
          void main() {
            vec3 d = normalize(vDir);
            vec3 col = mix(horizon * 1.5, zenith, smoothstep(0.0, 0.6, d.y));
            col += mix(sun, vec3(1.0), 0.4) * halo * (0.25 * pow(max(dot(d, sunDir), 0.0), 6.0) + 2.0 * pow(max(dot(d, sunDir), 0.0), 120.0));
            col = mix(horizon * 0.12, col, smoothstep(-0.04, 0.03, d.y));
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
    if (maps[pad]) scene.environment = maps[pad].texture;
  }, [maps, pad, scene]);

  return null;
}
