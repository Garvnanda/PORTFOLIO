import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, LinearMipmapLinearFilter, PlaneGeometry, ShaderMaterial, SRGBColorSpace } from 'three';
import { fetchGlobalLogbook, type GlobalLogbook } from '../store/globalLogbook';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import { awake, PANES, type Pane } from './aircraft';
import { atmosphere } from './atmosphere';
import {
  drawCareer, drawCompass, drawComputer, drawFlight, drawGauges, drawMain, drawNav, drawProject, drawSkills, drawWarnings,
  GAUGE, GAUGES, H, MAIN_H, MAIN_W, SWEEP, W, WARN_H, WARN_W,
} from './instruments';
import { frameClock } from './frameClock';

/**
 * The glass in the panel: nine screens and five round gauges, each lying in the frame the
 * aircraft's modeller made for it. They are part of the panel, not laid over it, so they
 * move with the aircraft on the same frame.
 */
const PROUD = 0.0006; // m off the glass behind it
/** Which way the panel leans, for a thing whose own front is +Z. */
export const lean = (p: Pane): [number, number, number] => [Math.atan2(-p.normal[1], p.normal[2]), 0, 0];
const SQUARE = new PlaneGeometry(1, 1);

const SCREEN = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vView;
    void main() {
      vUv = uv;
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vView = view.xyz;
      gl_Position = projectionMatrix * view;
    }
  `,
  /**
   * The picture, behind a sheet of glass with the evening in it. It is read a size finer than its
   * distance asks for, in four places in each pixel: one reading of the right size is a blur, and one
   * of a finer size crawls. The alpha of nothing says to `Effects.tsx` that this is writing, and not
   * to be smoothed.
   */
  glass: /* glsl */ `
    vec3 crisp(sampler2D from, vec2 at) {
      vec2 x = dFdx(at);
      vec2 y = dFdy(at);
      return (texture2D(from, at + x * 0.125 + y * 0.375, -1.2).rgb + texture2D(from, at - x * 0.125 - y * 0.375, -1.2).rgb
        + texture2D(from, at + x * 0.375 - y * 0.125, -1.2).rgb + texture2D(from, at - x * 0.375 + y * 0.125, -1.2).rgb) * 0.25;
    }
    uniform vec3 zenith;
    uniform float awake;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vView;
    vec3 behindGlass(vec3 c) {
      float edge = pow(1.0 - abs(dot(normalize(vView), normalize(vN))), 4.0);
      vec2 in01 = min(vUv, 1.0 - vUv);
      c *= awake * smoothstep(0.0, 0.012, min(in01.x, in01.y));
      return c + zenith * (0.05 + 0.6 * edge) * (0.4 + 0.9 * smoothstep(0.35, 0.65, vUv.x * 0.6 + vUv.y));
    }
  `,
};

/** @param fine how many pixels to one of the drawing. */
function screen(width: number, height: number, fine: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width * fine;
  canvas.height = height * fine;
  // Kept in ordinary memory. Drawn by the graphics chip, every upload made it stop and wait
  // for itself: thirty times a second, twenty milliseconds each, on an Intel laptop.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(fine, fine);
  ctx.fillRect(0, 0, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // Drawn at several times the size it is seen from the seat; unfiltered, text crawls.
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  const material = new ShaderMaterial({
    uniforms: { map: { value: texture }, awake, zenith: atmosphere.zenith },
    vertexShader: SCREEN.vertexShader,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      ${SCREEN.glass}
      void main() {
        gl_FragColor = vec4(behindGlass(crisp(map, vUv)), 0.0);
        #include <colorspace_fragment>
      }
    `,
  });
  return { ctx, texture, material };
}

let world: GlobalLogbook | null = null;

interface Unit {
  readonly pane: Pane;
  readonly face: ReturnType<typeof screen>;
  readonly draw: (ctx: CanvasRenderingContext2D) => void;
  /** s between redraws. Never quicker than 10Hz: see CLAUDE.md. */
  readonly every: number;
  wait: number;
}
/** Those that are read close up. The ones drawn ten times a second have to be handed over as often, and are less fine. */
const HD = 2;
const LIVE = 1.5;
const unit = (pane: number, draw: Unit['draw'], every: number, size: [number, number] = [W, H]): Unit => ({
  pane: PANES[pane], face: screen(...size, every > 0.1 ? HD : LIVE), draw, every, wait: every,
});
/** In the order of `PANES`, whose fourth and fifth are the two halves of one frame. */
const UNITS: readonly Unit[] = [
  unit(0, (ctx) => drawMain(ctx, world), 0.5, [MAIN_W, MAIN_H]),
  unit(1, drawFlight, 0.1),
  unit(2, drawSkills, 60), // These three only change when somebody changes them: see `stale`.
  unit(3, drawProject, 60),
  unit(4, drawCareer, 60),
  unit(5, drawCompass, 0.1),
  unit(6, drawNav, 0.1),
  unit(7, drawComputer, 0.25),
  unit(8, drawWarnings, 0.2, [WARN_W, WARN_H]),
];

const needles = { value: new Float32Array(GAUGES.length) };
const DIALS = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = GAUGE * GAUGES.length * HD;
  canvas.height = GAUGE * HD;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(HD, HD);
  drawGauges(ctx);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return texture;
})();
const GAUGE_FACES = GAUGES.map(
  (_, i) =>
    new ShaderMaterial({
      uniforms: { dials: { value: DIALS }, needles, awake, zenith: atmosphere.zenith, which: { value: i } },
      vertexShader: SCREEN.vertexShader,
      fragmentShader: /* glsl */ `
        uniform sampler2D dials;
        uniform float needles[${GAUGES.length}];
        uniform int which;
        ${SCREEN.glass}
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 0.985) discard;
          vec3 c = crisp(dials, vec2((vUv.x + float(which)) / ${GAUGES.length.toFixed(1)}, vUv.y));
          float a = (clamp(needles[which], -0.03, 1.03) - 0.5) * ${SWEEP.toFixed(4)};
          vec2 q = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
          float wide = mix(0.045, 0.012, clamp(q.y / 0.8, 0.0, 1.0));
          float needle = (1.0 - smoothstep(wide, wide + 0.02, abs(q.x))) * step(-0.2, q.y) * step(q.y, 0.80);
          // Its shadow falls on the face a little below it, which is what lifts it off.
          vec2 s = q + vec2(0.03, 0.03);
          c *= 1.0 - 0.7 * (1.0 - smoothstep(wide, wide + 0.05, abs(s.x))) * step(-0.2, s.y) * step(s.y, 0.80);
          c = mix(c, vec3(1.0, 0.578, 0.013), needle);
          c = mix(c, vec3(0.02), 1.0 - smoothstep(0.11, 0.13, r));
          c *= 1.0 - 0.8 * smoothstep(0.90, 0.985, r);
          gl_FragColor = vec4(behindGlass(c), 0.0);
          #include <colorspace_fragment>
        }
      `,
    }),
);

let next = 0;
/** They come up like tubes warming, not like a page loading. */
const WAKE_K = 2.2; // 1/s

/** At most one screen a frame, so nine of them never land on the same one. */
function redraw(): void {
  const dt = frameClock.delta;
  // Dark until somebody has sat down.
  const wanted = useGame.getState().phase === 'boot' ? 0 : 1;
  awake.value += (wanted - awake.value) * Math.min(1, dt * WAKE_K);
  for (let i = 0; i < GAUGES.length; i++) needles.value[i] += (GAUGES[i].read() - needles.value[i]) * Math.min(1, dt * 8);
  if (wanted === 0) return;

  let due = -1;
  for (let n = 0; n < UNITS.length; n++) UNITS[n].wait += dt;
  for (let n = 0; n < UNITS.length && due < 0; n++) {
    const i = (next + n) % UNITS.length;
    if (UNITS[i].wait >= UNITS[i].every) due = i;
  }
  if (due < 0) return;
  next = due + 1;
  const u = UNITS[due];
  u.wait = 0;
  u.draw(u.face.ctx);
  u.face.texture.needsUpdate = true;
}

/** What only changes when something is clicked should answer the click, not the clock. */
const stale = (): void => {
  for (const u of UNITS) u.wait = u.every;
};

export function Displays() {
  const landed = useGame((s) => s.phase === 'landed');
  useEffect(() => {
    const stops = [useGame.subscribe(stale), useSettings.subscribe(stale), useLogbook.subscribe(stale), useCockpit.subscribe((s, was) => s.hover === was.hover && stale())];
    return () => stops.forEach((stop) => stop());
  }, []);
  // Best effort. Null (no API, a slow one, a broken one) draws nothing.
  useEffect(() => {
    if (!landed) return;
    let live = true;
    void fetchGlobalLogbook().then((book) => {
      if (!live) return;
      world = book;
      stale();
    });
    return () => {
      live = false;
    };
  }, [landed]);

  useFrame(redraw);

  /** `over`: the warning strip has no frame to hide its edge behind, so it covers the old one's. */
  const place = (p: Pane, over = 1) => ({
    geometry: SQUARE,
    position: [p.at[0], p.at[1] + p.normal[1] * PROUD, p.at[2] + p.normal[2] * PROUD] as [number, number, number],
    rotation: lean(p),
    scale: [p.w * over, p.h * over, 1] as [number, number, number],
    renderOrder: -2,
  });
  return (
    <>
      {UNITS.map((u, i) => (
        <mesh key={i} name={i === 0 ? 'display' : undefined} material={u.face.material} {...place(u.pane, i === 8 ? 1.05 : 1)} />
      ))}
      {GAUGE_FACES.map((m, i) => (
        <mesh key={i} material={m} {...place(PANES[UNITS.length + i])} />
      ))}
    </>
  );
}
