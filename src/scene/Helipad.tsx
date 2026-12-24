import { useEffect } from 'react';
import { CanvasTexture, CircleGeometry, CylinderGeometry, MeshLambertMaterial, MeshStandardMaterial, SRGBColorSpace, TorusGeometry, Matrix4 } from 'three';
import { PAD } from '../sim/pad';
import { useGame } from '../store/useGame';
import { hash, MeshBuilder } from './meshKit';
import { lit, weather } from './surface';
import { FENCE_COLOR, FENCE_COUNT, FENCE_POST, FENCE_RADIUS, LAMP_COLOR, LAMP_COUNT, LAMP_RADIUS } from './terrainParts';

/**
 * The landing site and its compound. Two draw calls: the painted deck, and everything
 * that holds it up or stands around it. Sized from `sim/pad.ts`, so what the skids land on
 * and what is drawn are the same number.
 */
const R = PAD.deckRadius;
const TOP = PAD.elevation;

const CONCRETE = '#3c3c39';
const STEEL = '#33383c';
const DARK = '#101214';
const AMBER = '#7d5a1e';
const RED = '#5a1712';
const WHITE = '#77797a';

/** m, clear of the deck so the netting never shows above its edge on the approach. */
const NET_REACH = 1.3;

function paintDeck(): CanvasTexture {
  const size = 1024; // px across the deck
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const m = size / (R * 2); // px per metre
  ctx.fillStyle = '#222527';
  ctx.fillRect(0, 0, size, size);
  // Non-slip aggregate. Close up in the hover it is what shows the deck is moving under you.
  for (let i = 0; i < 26000; i++) {
    const shade = 18 + hash(i * 1.7) * 48;
    ctx.fillStyle = `rgb(${shade} ${shade + 2} ${shade + 4} / 45%)`;
    ctx.fillRect(hash(i * 2.3) * size, hash(i * 3.1) * size, 2 + hash(i) * 3, 2 + hash(i + 0.5) * 3);
  }
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgb(20 22 24 / 35%)';
  ctx.lineWidth = 3;
  for (let k = -2; k <= 2; k++) {
    ctx.strokeRect(k * 2.2 * m, -size, 0, size * 2);
    ctx.strokeRect(-size, k * 2.2 * m, size * 2, 0);
  }
  const ring = (radius: number, width: number, color: string) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * m;
    ctx.beginPath();
    ctx.arc(0, 0, radius * m, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(R - 0.2, 0.28, WHITE);
  ring(PAD.radius - 0.2, 0.4, AMBER);
  ctx.fillStyle = WHITE;
  for (const x of [-1.05, 1.05]) ctx.fillRect((x - 0.25) * m, -1.6 * m, 0.5 * m, 3.2 * m);
  ctx.fillRect(-1.05 * m, -0.25 * m, 2.1 * m, 0.5 * m);
  // Worn through where skids land and boots walk; paint is never whole on a working deck.
  for (let i = 0; i < 9000; i++) {
    const a = hash(i * 1.9) * Math.PI * 2;
    const d = Math.sqrt(hash(i * 2.7)) * R * m;
    ctx.fillStyle = `rgb(26 28 30 / ${20 + hash(i * 3.3) * 60}%)`;
    ctx.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1 + hash(i) * 6, 1 + hash(i + 0.3) * 4);
  }
  for (let i = 0; i < 40; i++) {
    const x = (hash(i * 7.1) - 0.5) * R * m * 1.5;
    const y = (hash(i * 5.3) - 0.5) * R * m * 1.5;
    const stain = ctx.createRadialGradient(x, y, 0, x, y, 20 + hash(i) * 70);
    stain.addColorStop(0, 'rgb(8 9 10 / 45%)');
    stain.addColorStop(1, 'rgb(8 9 10 / 0%)');
    ctx.fillStyle = stain;
    ctx.fillRect(-size, -size, size * 2, size * 2);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  // Seen at a grazing angle for the whole approach.
  texture.anisotropy = 8;
  return texture;
}

function buildStructure() {
  const b = new MeshBuilder();
  const ring = (radius: number, thick: number, y: number, paint: string, sides = 5) =>
    b.add(new TorusGeometry(radius, thick, sides, 48), paint, new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0));
  const around = (count: number, work: (sin: number, cos: number, i: number) => void, phase = 0) => {
    for (let i = 0; i < count; i++) {
      const a = ((i + phase) / count) * Math.PI * 2;
      work(Math.sin(a), Math.cos(a), i);
    }
  };

  // Deck edge, its girders and the plinth.
  b.add(new CylinderGeometry(R, R, 0.3, 48, 1, true).translate(0, TOP - 0.151, 0), WHITE);
  b.add(new CylinderGeometry(R, 1.9, 0.5, 24, 1, true).translate(0, TOP - 0.55, 0), STEEL);
  b.add(new CylinderGeometry(1.9, 2.1, TOP - 0.7, 20, 1, true).translate(0, (TOP - 0.7) / 2, 0), CONCRETE);
  around(10, (sin, cos) => {
    const foot = R - 0.9;
    b.tube([sin * foot, 0, cos * foot], [sin * foot, TOP - 0.3, cos * foot], 0.11, STEEL, 8);
    b.tube([sin * 2, 0.15, cos * 2], [sin * foot, TOP - 0.35, cos * foot], 0.05, STEEL, 5);
    b.box([0.5, 0.12, 0.5], [sin * foot, 0.06, cos * foot], CONCRETE);
  }, 0.5);

  // Safety netting: frames and three wires. A mesh infill would be all moiré at range.
  around(28, (sin, cos) => {
    const out = R + NET_REACH;
    b.tube([sin * R, TOP - 0.22, cos * R], [sin * out, TOP - 0.06, cos * out], 0.022, DARK, 4);
  });
  for (let i = 1; i <= 3; i++) ring(R + (NET_REACH * i) / 3, i === 3 ? 0.03 : 0.012, TOP - 0.22 + (0.16 * i) / 3, i === 3 ? AMBER : DARK, 4);

  // Lamp housings under the green sprites of PadLights, sixteen of them.
  around(16, (sin, cos) => b.box([0.14, 0.07, 0.14], [sin * (R - 0.02), TOP + 0.035, cos * (R - 0.02)], DARK));

  // Stairs down the far side, with a handrail.
  const steps = 7;
  for (let i = 0; i < steps; i++) {
    b.box([1.3, 0.06, 0.32], [0, TOP - ((i + 1) * TOP) / (steps + 1), R + 0.2 + i * 0.32], CONCRETE);
  }
  for (const x of [-0.68, 0.68]) {
    const end = R + 0.2 + steps * 0.32;
    b.tube([x, TOP - 0.1, R], [x, 0, end], 0.05, STEEL, 6);
    b.tube([x, TOP + 0.75, R + 0.35], [x, 0.9, end], 0.03, AMBER, 6);
    b.tube([x, 0, end], [x, 0.9, end], 0.03, AMBER, 6);
  }

  // The compound: fence posts with a rail, lamp posts, an equipment hut, a windsock.
  around(FENCE_COUNT, (sin, cos) => {
    b.box(FENCE_POST, [sin * FENCE_RADIUS, FENCE_POST[1] / 2, cos * FENCE_RADIUS], FENCE_COLOR);
  });
  around(LAMP_COUNT, (sin, cos) => {
    b.tube([sin * LAMP_RADIUS, 0, cos * LAMP_RADIUS], [sin * LAMP_RADIUS, 3.25, cos * LAMP_RADIUS], 0.11, LAMP_COLOR, 7, 0.07);
    b.box([0.42, 0.18, 0.42], [sin * LAMP_RADIUS, 3.35, cos * LAMP_RADIUS], DARK);
  });
  b.within([-15, 0, 9], [0, 0.5, 0], () => {
    b.box([4.2, 2.5, 3], [0, 1.25, 0], WHITE);
    b.box([4.6, 0.18, 3.4], [0, 2.6, 0], DARK);
    b.box([0.9, 1.9, 0.05], [0.9, 0.98, -1.51], '#15191c');
    b.box([1.2, 0.7, 0.05], [-0.9, 1.5, -1.51], lit('#ffb35c', 0.8));
    b.box([4.22, 0.22, 3.02], [0, 0.32, 0], AMBER);
  });
  b.within([6.5, 0, 7.5], [0, -0.7, 0], () => {
    b.box([1.1, 0.9, 0.5], [0, 0.45, 0], RED);
    b.box([1.16, 0.06, 0.56], [0, 0.93, 0], WHITE);
  });
  b.within([13, 0, 11], [0, 0, 0], () => {
    b.tube([0, 0, 0], [0, 5.4, 0], 0.08, WHITE, 8, 0.05);
    for (let i = 0; i < 5; i++) {
      const at = (k: number): [number, number, number] => [0.1 + k * 0.48, 5.3 - k * k * 0.03, 0];
      b.tube(at(i), at(i + 1), 0.3 - i * 0.032, i % 2 ? WHITE : '#7a2f14', 10, 0.268 - i * 0.032);
    }
  });
  return b.build();
}

const DECK = new CircleGeometry(R, 64).rotateX(-Math.PI / 2).translate(0, TOP, 0);
const DECK_PAINT = weather(new MeshStandardMaterial({ map: paintDeck(), roughness: 0.5 }), { scale: 3, stain: 0.5, gloss: 0.6 });
const STRUCTURE = buildStructure();
const PAINT = weather(new MeshLambertMaterial({ vertexColors: true }), { scale: 4, stain: 0.7 });

export function Helipad() {
  useEffect(() => useGame.getState().markReady('site'), []);
  return (
    <>
      <mesh geometry={DECK} material={DECK_PAINT} />
      <mesh geometry={STRUCTURE} material={PAINT} />
    </>
  );
}
