import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { WebGLRenderTarget, type Object3D } from 'three';
import { useGame } from '../store/useGame';

/**
 * Compiles every shader and uploads every buffer and texture before the visitor is
 * given the controls. Both normally happen the first time an object is *seen*,
 * which is why sites stutter a few seconds in.
 *
 * Renders into an off-screen target because that is what the post stack draws the
 * scene into. A program compiled for the canvas is a different program — the
 * output colour space is baked in — and warming up the wrong one warms up nothing.
 */
export function WarmUp() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const loaded = useGame((s) => s.ready.airframe && s.ready.site && s.ready.terrain);
  const markReady = useGame((s) => s.markReady);

  useEffect(() => {
    if (!loaded) return;
    let live = true;

    const warm = async () => {
      const target = new WebGLRenderTarget(1, 1);
      const hidden: Object3D[] = [];
      const culled: Object3D[] = [];
      const inTarget = <T,>(work: () => T): T => {
        gl.setRenderTarget(target);
        try {
          return work();
        } finally {
          gl.setRenderTarget(null);
        }
      };

      try {
        await inTarget(() => gl.compileAsync(scene, camera));
        scene.traverse((o) => {
          if (!o.visible) hidden.push(o);
          if (o.frustumCulled) culled.push(o);
        });
        for (const o of hidden) o.visible = true;
        for (const o of culled) o.frustumCulled = false;
        inTarget(() => gl.render(scene, camera));
      } finally {
        for (const o of hidden) o.visible = false;
        for (const o of culled) o.frustumCulled = true;
        target.dispose();
      }
    };

    warm()
      // A failed warm-up costs a hitch later. Refusing to start costs the visitor.
      .catch((error: unknown) => console.warn('shader warm-up failed', error))
      .finally(() => {
        if (live) markReady('displays');
      });
    return () => {
      live = false;
    };
  }, [loaded, gl, scene, camera, markReady]);

  return null;
}
