import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferAttribute, Color, PlaneGeometry, ShaderMaterial, ShapeGeometry, type BufferGeometry, type Mesh } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { setLine } from '../letters';
import { PAPER } from '../palette';
import { ENTRIES } from '../store/library';
import { TIMES, useSettings } from '../store/useSettings';
import { useGame } from '../store/useGame';
import { frameClock } from './frameClock';
import { air, ribbon, stepRibbon } from './ribbon';
import { outlines } from './lettering';
import { AWAY, halfAcross, raise, stage, stepStudio } from './stage';
import { THEMES } from './themes';
import { switches } from './switches';

/** The start screen's backdrop and its word: see `stage.ts` for what they do. */

// --- The backdrop

const colours = {
  side: { value: THEMES[stage.hour].side.clone() },
  middle: { value: THEMES[stage.hour].middle.clone() },
};
const open = { value: 0 };
const aspect = { value: 1 };
const lean = { value: 0 };
const COLOUR_K = 6; // 1/s
/** The weather there will be, as far as a studio can have any: 0 to 1. */
const haze = { value: 0 };
const rain = { value: 0 };

/** Two dark sides with round edges and what is between them, or the sides alone to go in front of everything. */
const backdrop = (sidesOnly: boolean) =>
  new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: sidesOnly,
    uniforms: { ...colours, open, aspect, lean, haze, rain, clock: switches.clock },
    vertexShader: 'varying vec2 vAt; uniform float aspect; void main() { vAt = position.xy * vec2(aspect, 1.0); gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 side;
      uniform vec3 middle;
      uniform float open;
      uniform float lean;
      uniform float haze;
      uniform float rain;
      uniform float clock;
      varying vec2 vAt;
      /** Streaks in columns, each falling at its own time. */
      float falling(vec2 p, float columns, float speed) {
        p.x += p.y * 0.09;
        float column = floor(p.x * columns);
        float chance = fract(sin(column * 91.7) * 4375.5);
        float y = fract(p.y * 0.55 + clock * speed * (0.8 + 0.4 * chance) + chance * 7.0);
        return smoothstep(0.80, 1.0, 1.0 - y) * step(0.62, fract(chance * 17.0)) * smoothstep(0.5, 0.2, abs(fract(p.x * columns) - 0.5));
      }
      void main() {
        float edge = open + 0.36 * vAt.y * vAt.y - abs(vAt.x - lean);
        float between = smoothstep(-0.003 - 0.55 * haze, 0.003 + 0.55 * haze, edge);
        float r = length(vAt * vec2(0.62, 1.0));
        vec3 dark = side * (1.12 - 0.42 * smoothstep(0.2, 1.5, r));
        vec3 light = middle * (1.06 - 0.34 * smoothstep(0.1, 1.25, r));
        ${sidesOnly ? 'if (between > 0.999) discard; gl_FragColor = vec4(dark, 1.0 - between);' : `vec3 c = mix(dark, light, between);
        c = mix(c, middle * 0.72 + 0.10, 0.55 * haze);
        if (rain > 0.01) c += (0.25 * middle + 0.05) * rain * (falling(vAt, 46.0, 1.5) + 0.6 * falling(vAt + 3.7, 83.0, 1.1));
        gl_FragColor = vec4(c, 1.0);`}
        #include <colorspace_fragment>
      }
    `,
  });
const BEHIND = backdrop(false);
const IN_FRONT = backdrop(true);
const SHEET = new PlaneGeometry(2, 2);

// --- The words

const LEAD = 122; // from one line to the next, with capitals a hundred high

interface Word {
  readonly geometry: BufferGeometry;
  readonly w: number;
  readonly h: number;
}

/** In the middle of itself. Each letter knows how many come before it, and on which line it stands. */
function word(lines: readonly string[]): Word {
  const parts: BufferGeometry[] = [];
  const h = 100 + LEAD * (lines.length - 1);
  let widest = 0;
  lines.forEach((text, row) => {
    const line = setLine(text);
    widest = Math.max(widest, line.w);
    const foot = h / 2 - 100 - row * LEAD;
    line.letters.forEach(({ d, x }, i) => {
      const g = new ShapeGeometry(outlines(d), 14).translate(x - line.w / 2, foot, 0);
      const order = new Float32Array(g.getAttribute('position').count * 2);
      for (let k = 0; k < order.length; k += 2) order.set([i + row * 2, foot], k);
      g.setAttribute('order', new BufferAttribute(order, 2));
      parts.push(g);
    });
  });
  return { geometry: mergeGeometries(parts), w: widest, h };
}
const NAME = ENTRIES.about[0].name.toUpperCase();
/** The name on one line and on two, and the hours. */
const WORDS = [word([NAME]), word(NAME.split(' ')), ...TIMES.map((t) => word([t.toUpperCase()]))];

const shown = { value: 0 };
const gone = { value: -1 };
/**
 * Each letter comes up out of the line it stands on, one after the other, and leaves over the
 * top. It is a thing in the room: the nose of the aircraft is in front of it and the tail behind.
 */
const INK = new ShaderMaterial({
  uniforms: { shown, gone, paper: { value: new Color(PAPER) } },
  vertexShader: /* glsl */ `
    attribute vec2 order;
    uniform float shown;
    uniform float gone;
    varying float vHigh;
    void main() {
      float t = clamp((shown - 0.10 - order.x * 0.045) / 0.75, 0.0, 1.0);
      float up = (pow(1.0 - t, 5.0)) * -112.0;
      if (gone >= 0.0) { float u = clamp((gone - order.x * 0.02) / 0.30, 0.0, 1.0); up += u * u * u * 112.0; }
      vHigh = position.y + up - order.y;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y + up, 0.0, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 paper;
    varying float vHigh;
    void main() {
      if (vHigh < -3.0 || vHigh > 103.0) discard;
      gl_FragColor = vec4(paper, 1.0);
      #include <colorspace_fragment>
    }
  `,
});
/** m behind the middle of the aircraft. */
const BEHIND_IT = 1.2;
/** Of the window, at most: across, and up and down. */
const FILLS = { wide: 0.885, tall: 0.9, high: 0.44 } as const;
/** How far over the middle, in halves of the window's height: the name clear of the cabin, the hours right behind it. */
const OVER = { name: 0.4, hour: 0.1 } as const;

export function Studio() {
  const back = useRef<Mesh>(null);
  const front = useRef<Mesh>(null);
  const words = useRef<(Mesh | null)[]>([]);
  const ready = useGame((s) => s.ready.displays);
  useEffect(() => {
    if (ready) raise();
  }, [ready]);

  useFrame(({ size, camera }) => {
    stage.camera = camera;
    const inside = useGame.getState().phase === 'boot';
    if (back.current) back.current.visible = inside;
    if (front.current) front.current.visible = stage.over;
    const across = size.width / size.height;
    const up = stage.word === 0 ? (across > 1 ? 0 : 1) : stage.word + 1;
    for (let i = 0; i < WORDS.length; i++) {
      const mesh = words.current[i];
      if (!mesh) continue;
      mesh.visible = inside && i === up;
      if (!mesh.visible) continue;
      const far = AWAY + BEHIND_IT;
      const half = (halfAcross(across) * far) / AWAY;
      const { w, h } = WORDS[i];
      const scale = Math.min((half * 2 * (across > 1 ? FILLS.wide : FILLS.tall)) / w, ((half * 2) / across) * FILLS.high / h);
      mesh.scale.setScalar(scale);
      mesh.position.set(-0.18 * stage.pointerX, (half / across) * (stage.word ? OVER.hour : OVER.name) + 0.06 * stage.pointerY, -far);
    }
    ribbon.visible = inside && ribbon.visible;
    if (!inside && !stage.over) return;
    stepStudio(frameClock.delta);
    if (inside) stepRibbon(frameClock.delta);
    air.value.copy(colours.side.value);
    shown.value = stage.shown;
    gone.value = stage.gone;
    open.value = stage.open;
    aspect.value = across;
    lean.value = -0.05 * stage.pointerX;
    const k = 1 - Math.exp(-COLOUR_K * frameClock.delta);
    const { weather } = useSettings.getState();
    haze.value += ((weather === 'haze' && !stage.over ? 1 : 0) - haze.value) * k;
    rain.value += ((weather === 'rain' ? 1 : 0) - rain.value) * k;
    colours.side.value.lerp(THEMES[stage.hour].side, k);
    colours.middle.value.lerp(THEMES[stage.hour].middle, k);
  });

  return (
    <>
      <mesh ref={back} geometry={SHEET} material={BEHIND} frustumCulled={false} renderOrder={-1000} />
      {WORDS.map((w, i) => (
        <mesh key={i} name={`word-${i}`} ref={(m) => void (words.current[i] = m)} geometry={w.geometry} material={INK} frustumCulled={false} renderOrder={-999} />
      ))}
      <primitive object={ribbon} />
      <mesh ref={front} geometry={SHEET} material={IN_FRONT} frustumCulled={false} renderOrder={1000} visible={false} />
    </>
  );
}
