import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Leva } from 'leva';
import { Perf } from 'r3f-perf';
import { initColdRun } from './coldRun';

const IS_DEV = import.meta.env.DEV;

/** Leva tuning panel. Renders outside <Canvas>. */
export function Dev() {
  // Discoverability counters for the Phase 2 exit criterion. Listener only, so
  // it costs nothing until `window.__coldRun()` is called.
  useEffect(() => {
    if (!IS_DEV) return;
    return initColdRun();
  }, []);

  return <Leva collapsed hidden={!IS_DEV} />;
}

/**
 * Draw calls / triangles / GPU memory. Stays on screen for the rest of the
 * project — the budget in TECHNICAL.md is a ceiling, and an unwatched ceiling
 * gets breached. Renders inside <Canvas>.
 */
export function DevPerf() {
  return (
    <>
      <DevBudget />
      {/* Bottom-left: the HUD readout owns the top-left corner. */}
      {IS_DEV && <Perf position="bottom-left" />}
    </>
  );
}

/**
 * Exposes `window.__budget()` in dev — draw calls, triangles, programs.
 *
 * The r3f-perf overlay is the human-facing version; this one exists so the
 * numbers can be read programmatically during a budget audit. It renders one
 * frame on demand and reads `renderer.info` rather than sampling the frame
 * loop, so it answers immediately.
 */
function DevBudget() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);

  useEffect(() => {
    if (!IS_DEV) return;
    Object.assign(window, {
      // Every cockpit-framing bug this project has had was found by measuring
      // the live scene graph, not by reading the model in Blender. Keep the
      // handle: `__scene.getObjectByName(...)` plus a Box3 answers "where
      // exactly is the panel" in one console line.
      __scene: scene,
      __camera: camera,
      __budget: () => {
        gl.info.reset();
        gl.render(scene, camera);
        const { render, memory, programs } = gl.info;
        return {
          drawCalls: render.calls,
          triangles: render.triangles,
          geometries: memory.geometries,
          textures: memory.textures,
          programs: programs?.length ?? 0,
        };
      },
    });
  }, [gl, scene, camera]);

  return null;
}
