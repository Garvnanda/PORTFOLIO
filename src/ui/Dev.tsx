import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { Perf } from 'r3f-perf';
import type { Mesh, MeshStandardMaterial, Texture } from 'three';
import { switches } from '../scene/switches';
import { lens, look, resetLook } from '../sim/look';
import { flight } from '../sim/state';
import { operate, useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { initColdRun } from './coldRun';

const PERF_STYLE = { top: 86, left: 18 };

/**
 * Draw calls / triangles / GPU memory, for whoever adds `?perf` to the address: the owner
 * wants to see the site and not the meter. The budget in TECHNICAL.md is watched by the
 * browser tests all the same, through `__budget`. Loaded dynamically and only in dev (see
 * App.tsx), so neither this file nor r3f-perf exists in the production bundle.
 */
export default function DevTools() {
  // Discoverability counters for the Phase 2 exit criterion. Listener only, so
  // it costs nothing until `window.__coldRun()` is called.
  useEffect(() => initColdRun(), []);
  const shown = new URLSearchParams(window.location.search).has('perf');
  return (
    <>
      <DevBudget />
      {/* Under the HUD readout: the bottom-left corner is the hover display's. */}
      {shown && <Perf position="top-left" style={PERF_STYLE} />}
    </>
  );
}

/** Decoded size with mips — what the texture costs on the GPU, not what it downloaded as. */
const textureMB = (t: Texture): number => {
  const image = t.image as { width?: number; height?: number } | null;
  return ((image?.width ?? 0) * (image?.height ?? 0) * 4 * 1.33) / 1e6;
};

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
    Object.assign(window, {
      // Every cockpit-framing bug this project has had was found by measuring
      // the live scene graph, not by reading the model in Blender. Keep the
      // handle: `__scene.getObjectByName(...)` plus a Box3 answers "where
      // exactly is the panel" in one console line.
      __scene: scene,
      __camera: camera,
      __gl: gl,
      /**
       * The live flight state — put the aircraft anywhere without flying
       * it there, which is most of what tuning the feel needs.
       *
       * It has to be handed out from inside the app's own module graph like
       * this. A bare `await import('/src/sim/state.ts')` typed into devtools
       * resolves to a *different* module instance once Vite has hot-reloaded
       * anything that session, so mutating it reads as working and moves
       * nothing on screen.
       */
      __flight: flight,
      __game: useGame,
      __cockpit: { operate, state: useCockpit, switches, look, lens, resetLook },
      __budget: () => {
        const textures = new Set<Texture>();
        scene.traverse((o) => {
          const material = (o as Mesh).material as MeshStandardMaterial | undefined;
          for (const v of Object.values(material ?? {})) if ((v as Texture | null)?.isTexture) textures.add(v as Texture);
        });
        gl.info.reset();
        gl.render(scene, camera);
        const { render, memory, programs } = gl.info;
        return {
          drawCalls: render.calls,
          triangles: render.triangles,
          geometries: memory.geometries,
          textures: memory.textures,
          programs: programs?.length ?? 0,
          modelTextureMB: Math.round([...textures].reduce((sum, t) => sum + textureMB(t), 0)),
        };
      },
    });
  }, [gl, scene, camera]);

  return null;
}
