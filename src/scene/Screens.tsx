import { useEffect, useRef, type Ref } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  SRGBColorSpace,
  type Mesh,
} from 'three';
import { CHAPTERS } from '../content/chapters';
import { PAD_CONDITIONS } from '../sim/conditions';
import { press } from '../sim/input';
import { PAD } from '../sim/pad';
import { flight } from '../sim/state';
import { fetchGlobalLogbook, type GlobalLogbook } from '../store/globalLogbook';
import { useGame } from '../store/useGame';
import { useLogbook } from '../store/useLogbook';
import { ATTITUDE_SCREEN, MAIN_SCREEN, MAP_SCREEN, PANEL_AT, PANEL_TILT, type Screen } from './cabin';
import { frameClock } from './frameClock';

/**
 * The three screens of the instrument panel: attitude, the chapter display, and a map.
 *
 * They are part of the panel, not laid over it. Each is a face seated behind its bezel,
 * textured from a canvas, so it moves with the aircraft on the same frame and the stick
 * passes in front of it. The page itself, which has to be selectable text, takes over from
 * the picture of it only once the camera has stopped in front: see `ui/Chapter.tsx`.
 */

/** Redrawn at 10Hz. See CLAUDE.md: nobody notices, and each redraw is a texture upload. */
const REDRAW = 0.1; // s
const PROUD = 0.001; // m off the panel's face

const W = 192; // px, one of the two small screens; they share a canvas side by side
const H = 272; // px
const MAIN_W = 768; // px
const MAIN_H = 544; // px

const MS_TO_KT = 1.94384;
const M_TO_FT = 3.28084;
/** Nose-up of one radian, in pixels of horizon travel. */
const PITCH_PX = 260;
/** Map scales, metres from centre to edge. The tightest that still holds the pad is used. */
const RANGES = [45, 150, 500, 1600] as const;

const GLASS = '#0d181d';
const MINT = '#7de3c3';
const AMBER = '#ffb020';
const GREY = '#93aeb6';
const FONT = 'ui-monospace, Consolas, monospace';

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = GLASS;
  ctx.fillRect(0, 0, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // Drawn at three times the size it is seen from the seat; unfiltered, text crawls.
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  return { ctx, texture, material: new MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }) };
}
const small = surface(W * 2, H);
const main = surface(MAIN_W, MAIN_H);

function face(screens: readonly Screen[]): BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  screens.forEach((s, n) => {
    for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      position.push(s.x + (x - 0.5) * s.w, (y - 0.5) * s.h, PROUD);
      uv.push((n + x) / screens.length, y);
    }
    index.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
const SMALL_FACE = face([ATTITUDE_SCREEN, MAP_SCREEN]);
const MAIN_FACE = face([MAIN_SCREEN]);

function drawAttitude(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  ctx.translate(W / 2, H / 2);
  ctx.save();
  // Positive roll is right side down, so the world outside turns the other way.
  ctx.rotate(-flight.roll);
  ctx.translate(0, flight.pitch * PITCH_PX);
  ctx.fillStyle = '#2f7fc4';
  ctx.fillRect(-W * 2, -H * 2, W * 4, H * 2);
  ctx.fillStyle = '#7a5530';
  ctx.fillRect(-W * 2, 0, W * 4, H * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-W * 2, -2, W * 4, 4);
  for (let i = 1; i <= 2; i++) {
    ctx.fillRect(-14 * i, -34 * i, 28 * i, 3);
    ctx.fillRect(-14 * i, 34 * i - 3, 28 * i, 3);
  }
  ctx.restore();
  ctx.fillStyle = '#ffd23c';
  ctx.fillRect(-52, -4, 32, 8);
  ctx.fillRect(20, -4, 32, 8);
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();

  ctx.fillStyle = 'rgb(0 0 0 / 65%)';
  ctx.fillRect(0, 0, W, 46);
  ctx.fillRect(0, H - 46, W, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 36px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(Math.abs(flight.speed * MS_TO_KT).toFixed(0), 10, 25);
  ctx.fillText((flight.pos.y * M_TO_FT).toFixed(0), 10, H - 21);
  ctx.fillStyle = MINT;
  ctx.font = `600 22px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText('KT', W - 10, 25);
  ctx.fillText('FT', W - 10, H - 21);
}

function drawMap(ctx: CanvasRenderingContext2D): void {
  const cx = W * 1.5;
  const cy = H / 2 + 14;
  const edge = W / 2 - 8;
  ctx.fillStyle = GLASS;
  ctx.fillRect(W, 0, W, H);

  const dx = PAD.x - flight.pos.x;
  const dz = PAD.z - flight.pos.z;
  const distance = Math.sqrt(dx * dx + dz * dz);
  let range: number = RANGES[RANGES.length - 1];
  for (let i = RANGES.length - 1; i >= 0; i--) if (distance < RANGES[i] * 0.95) range = RANGES[i];
  const scale = edge / range;

  ctx.strokeStyle = '#2c6e63';
  ctx.lineWidth = 3;
  for (let ring = 1; ring <= 2; ring++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (edge * ring) / 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Into the aircraft's own axes: ahead is up, the pilot's right is right.
  const sin = Math.sin(flight.heading);
  const cos = Math.cos(flight.heading);
  const hold = Math.min(1, range / Math.max(distance, 0.001)) * scale;
  const px = cx + (-dx * cos + dz * sin) * hold;
  const py = cy - (dx * sin + dz * cos) * hold;
  ctx.strokeStyle = distance <= PAD.deckRadius ? '#39d98a' : '#ff5cf0';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(px, py);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px, py, Math.max(PAD.deckRadius * scale, 10), 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 13);
  ctx.lineTo(cx + 9, cy + 10);
  ctx.lineTo(cx - 9, cy + 10);
  ctx.fill();
  ctx.fillStyle = MINT;
  ctx.font = `600 22px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${range} M`, W + 10, 22);
}

function text(value: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left'): void {
  const { ctx } = main;
  ctx.font = `600 ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y, MAIN_W - 60);
}

const CENTRE = MAIN_W / 2;
let world: GlobalLogbook | null = null;

/** What the main display says. Big type: from the seat it is some 200 pixels across. */
function drawMain(distance: number): void {
  const { ctx } = main;
  const { phase, pad, nextPad, lastGrade } = useGame.getState();
  ctx.fillStyle = GLASS;
  ctx.fillRect(0, 0, MAIN_W, MAIN_H);
  if (phase === 'boot') return;

  if (phase === 'chapter') {
    // The page's own heading, in its own place, so the hand-over to it is not a jump.
    text(CHAPTERS[pad].code, 40, 50, 30, AMBER);
    ctx.fillStyle = '#24343c';
    ctx.fillRect(40, 84, MAIN_W - 80, 2);
    return;
  }

  if (lastGrade && (phase === 'landed' || phase === 'board')) {
    text(String(lastGrade.score), CENTRE, 170, 230, MINT, 'center');
    text(lastGrade.verdict, CENTRE, 340, 58, AMBER, 'center');
    text(
      `${lastGrade.fpm.toFixed(0)} FPM · ${lastGrade.offset.toFixed(1)} M OFF · ${lastGrade.drift.toFixed(1)} M/S DRIFT`,
      CENTRE, 420, 32, GREY, 'center',
    );
    const best = useLogbook.getState().best[pad] ?? lastGrade.score;
    text(`YOUR BEST HERE ${best}${world ? ` · ALL PILOTS ${world.best}` : ''}`, CENTRE, 480, 32, GREY, 'center');
    return;
  }

  const to = phase === 'cruise' ? nextPad : pad;
  text(`PAD ${to + 1}`, 40, 76, 76, AMBER);
  text(PAD_CONDITIONS[to].time, MAIN_W - 40, 76, 40, GREY, 'right');
  ctx.fillStyle = '#24343c';
  ctx.fillRect(40, 134, MAIN_W - 80, 3);
  if (phase === 'cruise') {
    text('EN ROUTE', CENTRE, 330, 96, MINT, 'center');
    return;
  }
  text(String(distance), CENTRE, 290, 210, MINT, 'center');
  text('METRES TO PAD', CENTRE, 440, 48, GREY, 'center');
}

let since = REDRAW;
let shown = -1;
let stale = true;

function redraw(): void {
  since += frameClock.delta;
  if (since < REDRAW) return;
  since = 0;
  if (useGame.getState().phase === 'boot') return; // Dark glass until the self-test is done.
  drawAttitude(small.ctx);
  drawMap(small.ctx);
  small.texture.needsUpdate = true;

  // Tens of metres: single ones would be a big upload ten times a second to say nothing new.
  const distance = Math.round(Math.hypot(flight.pos.x - PAD.x, flight.pos.z - PAD.z) / 10) * 10;
  if (!stale && distance === shown) return;
  stale = false;
  shown = distance;
  drawMain(distance);
  main.texture.needsUpdate = true;
}

/** Further than this between press and release was a look around, not a click. */
const DRAG = 5; // px

export function Screens({ display }: { display: Ref<Mesh> }) {
  const landed = useGame((s) => s.phase === 'landed');
  const hot = useRef(false);

  useEffect(() => useGame.subscribe(() => (stale = true)), []);
  // Best effort. Null — no API, a slow one, a broken one — draws nothing.
  useEffect(() => {
    if (!landed) return;
    let live = true;
    void fetchGlobalLogbook().then((book) => {
      if (!live) return;
      world = book;
      stale = true;
    });
    return () => {
      live = false;
    };
  }, [landed]);
  useEffect(() => {
    if (!landed || !hot.current) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = '';
    };
  }, [landed]);

  useFrame(redraw);

  const hover = (over: boolean) => () => {
    hot.current = over;
    document.body.style.cursor = over && landed ? 'pointer' : '';
  };
  const open = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta <= DRAG) press('Display');
  };

  return (
    <group position={PANEL_AT} rotation={PANEL_TILT}>
      <mesh geometry={SMALL_FACE} material={small.material} renderOrder={-2} />
      <mesh
        ref={display}
        name="display"
        geometry={MAIN_FACE}
        material={main.material}
        renderOrder={-2}
        onClick={open}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      />
    </group>
  );
}
