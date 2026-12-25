import { useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, LinearMipmapLinearFilter, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector2 } from 'three';
import { flight } from '../sim/state';
import { fetchGlobalLogbook, type GlobalLogbook } from '../store/globalLogbook';
import { useCockpit } from '../store/useCockpit';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { useSettings } from '../store/useSettings';
import { awake, PANES, type Pane } from './aircraft';
import { atmosphere } from './atmosphere';
import {
  drawCard, drawComputer, drawGauges, drawMain, drawNav, drawWarnings, GAUGE, GAUGES, H, MAIN_H, MAIN_W, STRIP_H, STRIP_W, SWEEP, W,
} from './instruments';
import { frameClock } from './frameClock';

/**
 * The glass in the panel: three large screens, the strip over them, the computer's, and five round
 * gauges, each lying in its hole in the plate. They are part of the panel, not laid over it, so they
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
  /** The picture, behind a sheet of glass with the evening in it. */
  glass: /* glsl */ `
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

function screen(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // Kept in ordinary memory. Drawn by the graphics chip, every upload made it stop and wait
  // for itself: thirty times a second, twenty milliseconds each, on an Intel laptop.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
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
        gl_FragColor = vec4(behindGlass(texture2D(map, vUv).rgb), 1.0);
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
const unit = (pane: number, draw: Unit['draw'], every: number, size: [number, number] = [W, H]): Unit => ({
  pane: PANES[pane], face: screen(...size), draw, every, wait: every,
});
const LARGE: [number, number] = [MAIN_W, MAIN_H];
/** In the order of `PANES`. */
const UNITS: readonly Unit[] = [
  unit(0, (ctx) => drawMain(ctx, world), 0.5, LARGE),
  unit(1, drawCard, 60, LARGE), // This one only changes when somebody changes it: see `stale`.
  unit(2, drawNav, 0.1, LARGE),
  unit(3, drawWarnings, 0.2, [STRIP_W, STRIP_H]),
  unit(4, drawComputer, 0.25),
];

const needles = { value: new Float32Array(GAUGES.length) };
/** rad, how far over it is, and how far up it looks: for the ball in the middle. */
const tilt = { value: new Vector2() };
const BALL = 2;
const DIALS = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = GAUGE * GAUGES.length;
  canvas.height = GAUGE;
  drawGauges(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return texture;
})();
const GAUGE_FACES = GAUGES.map(
  (_, i) =>
    new ShaderMaterial({
      uniforms: { dials: { value: DIALS }, needles, tilt, awake, zenith: atmosphere.zenith, which: { value: i } },
      vertexShader: SCREEN.vertexShader,
      fragmentShader: /* glsl */ `
        uniform sampler2D dials;
        uniform float needles[${GAUGES.length}];
        uniform int which;
        uniform vec2 tilt;
        ${SCREEN.glass}
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 0.985) discard;
          vec3 c = texture2D(dials, vec2((vUv.x + float(which)) / ${GAUGES.length.toFixed(1)}, vUv.y)).rgb;
          float a = (clamp(needles[which], -0.03, 1.03) - 0.5) * ${SWEEP.toFixed(4)};
          vec2 q = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
          float wide = mix(0.045, 0.012, clamp(q.y / 0.8, 0.0, 1.0));
          float needle = (1.0 - smoothstep(wide, wide + 0.02, abs(q.x))) * step(-0.2, q.y) * step(q.y, 0.80);
          // Its shadow falls on the face a little below it, which is what lifts it off.
          vec2 s = q + vec2(0.03, 0.03);
          c *= 1.0 - 0.7 * (1.0 - smoothstep(wide, wide + 0.05, abs(s.x))) * step(-0.2, s.y) * step(s.y, 0.80);
          c = mix(c, vec3(1.0, 0.578, 0.013), needle);
          c = mix(c, vec3(0.02), 1.0 - smoothstep(0.11, 0.13, r));
          if (which == ${BALL}) {
            // The world outside, as somebody would see it who had no window: it tips, and the little wings do not.
            float s = sin(tilt.x);
            float k = cos(tilt.x);
            vec2 w = vec2(p.x * k + p.y * -s, p.x * s + p.y * k);
            float up = w.y + tilt.y * 1.6;
            float fine = fwidth(up) + 0.004;
            c = mix(vec3(0.035, 0.030, 0.026), vec3(0.17, 0.25, 0.33), smoothstep(-fine, fine, up)) * (1.0 - 0.35 * r * r);
            c = mix(c, vec3(0.90), 1.0 - smoothstep(0.012, 0.012 + fine, abs(up)));
            float rung = abs(fract(up / 0.28 + 0.5) - 0.5) * 0.28;
            c = mix(c, vec3(0.75), (1.0 - smoothstep(0.006, 0.006 + fine, rung)) * step(abs(w.x), 0.20) * step(0.1, abs(up)) * step(abs(up), 0.72));
            float wings = step(0.24, abs(p.x)) * step(abs(p.x), 0.62) * step(abs(p.y), 0.028) + step(length(p), 0.05);
            c = mix(c, vec3(1.0, 0.578, 0.013), min(wings, 1.0));
          }
          c *= 1.0 - 0.8 * smoothstep(0.90, 0.985, r);
          gl_FragColor = vec4(behindGlass(c), 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
);

let next = 0;
/** They come up like tubes warming, not like a page loading. */
const WAKE_K = 2.2; // 1/s

/** At most one screen a frame, so that no two of them land on the same one. */
function redraw(): void {
  const dt = frameClock.delta;
  // Dark until somebody has sat down.
  const wanted = useGame.getState().phase === 'boot' ? 0 : 1;
  awake.value += (wanted - awake.value) * Math.min(1, dt * WAKE_K);
  for (let i = 0; i < GAUGES.length; i++) needles.value[i] += (GAUGES[i].read() - needles.value[i]) * Math.min(1, dt * 8);
  tilt.value.set(flight.roll, flight.pitch);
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

  const place = (p: Pane) => ({
    geometry: SQUARE,
    position: [p.at[0], p.at[1] + p.normal[1] * PROUD, p.at[2] + p.normal[2] * PROUD] as [number, number, number],
    rotation: lean(p),
    scale: [p.w, p.h, 1] as [number, number, number],
    renderOrder: -2,
  });
  return (
    <>
      {UNITS.map((u, i) => (
        <mesh key={i} name={i === 0 ? 'display' : undefined} material={u.face.material} {...place(u.pane)} />
      ))}
      {GAUGE_FACES.map((m, i) => (
        <mesh key={i} material={m} {...place(PANES[UNITS.length + i])} />
      ))}
    </>
  );
}
