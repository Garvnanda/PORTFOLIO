import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { WebGLRenderTarget, type Object3D } from 'three';
import { PAGES } from '../content/portfolio';
import { padOf } from '../store/library';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { setLoaded } from '../ui/loader';
import { curtain } from './Effects';
import { frameClock } from './frameClock';
import { fit } from './QualityProbe';

const frame = (): Promise<number> => new Promise(requestAnimationFrame);
/** A machine that cannot get through it in this long is let off the rest: a hitch later is less than a wait now. */
const PATIENCE = 5000; // ms
let started = 0; // ms
const frames = async (count: number): Promise<void> => {
  for (let i = 0; i < count && (i === 0 || performance.now() - started < PATIENCE); i++) await frame();
};

/** One a frame, and all of them are drawn afresh when somebody sits down. */
const SCREENS = 9;

/**
 * Everything the first minute can bring, once, behind the loader: the seat with its screens
 * coming on, the settings, the controls, all five pages. The first time any of it is shown the
 * browser has type to measure and pictures to hand over, up to 80 ms of it in one frame, which
 * no amount of compiling beforehand does away with. The second time there is nothing left to do.
 *
 * It sets the state and does not go through `open` or `flyTo`, which would mark things as read.
 */
async function rehearse(live: () => boolean): Promise<void> {
  // What was still loading would be in the way of the measuring.
  while (live() && !useGame.getState().ready.audio) await frame();
  if (!live()) return;
  started = performance.now();
  const { ready: _ready, autoTier: _tier, ...before } = useGame.getState();
  const { auto } = useCockpit.getState();
  const { setState } = useGame;
  try {
    curtain.down = true;
    let refresh = 1 / 60; // s, or whatever shorter time the display shows itself capable of
    for (let i = 0, last = await frame(); i < 8; i++) {
      const now = await frame();
      if (now > last) refresh = Math.min(refresh, (now - last) / 1000);
      last = now;
    }
    curtain.down = false;

    useCockpit.setState({ auto: false, tour: -1 });
    setState({ phase: 'landed', view: 'first' });
    await frames(SCREENS + 3);
    setState({ overhead: true });
    await frames(3);
    setState({ overhead: false, phase: 'flying', onPad: false });
    await frames(6);
    setLoaded(0.75);
    const pace = await fit(refresh, frame);
    setLoaded(0.85);
    for (const id of PAGES) {
      setState({ phase: 'page', view: 'stand', section: id, item: 0, pad: padOf(id), onPad: true });
      await frames(4);
    }
    // Half a refresh short of it, for clocks that are not exact.
    frameClock.gap = (pace - 0.5) * refresh;
  } finally {
    curtain.down = false;
    useCockpit.setState({ auto, tour: null });
    setState(before);
    setLoaded(1);
  }
  // And lifted on a picture that is moving evenly.
  const soon = performance.now() + 1000;
  for (let even = 0, last = await frame(); even < 12 && performance.now() < soon; ) {
    const now = await frame();
    even = now - last < 25 ? even + 1 : 0;
    last = now;
  }
}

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
      .then(() => rehearse(() => live))
      .finally(() => {
        if (live) markReady('displays');
      });
    return () => {
      live = false;
    };
  }, [loaded, gl, scene, camera, markReady]);

  return null;
}
