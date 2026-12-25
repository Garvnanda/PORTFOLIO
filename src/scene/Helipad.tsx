import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CanvasTexture, CircleGeometry, CylinderGeometry, MeshLambertMaterial, MeshStandardMaterial, SRGBColorSpace, TorusGeometry, Matrix4, type BufferGeometry, type Group } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DECK as RISE, DECK_RADIUS, nearestPad, PAD_RADIUS, PADS } from '../sim/pad';
import { flight } from '../sim/state';
import { useGame } from '../store/useGame';
import { SUN } from '../palette';
import { atmosphere } from './atmosphere';
import { hash, MeshBuilder } from './meshKit';
import { BEAMS, beamUniforms } from './glsl';
import { weather } from './surface';
import { LAMP_COUNT, LAMP_RADIUS } from './city';

/**
 * The four places to land. Sized from `sim/pad.ts`, so what the skids land on and what is
 * drawn are the same number.
 *
 * Three draw calls: the painted decks, what holds them up, and the compound round one: rails,
 * netting, lamps, a hut. There is a single compound, and it is wherever the aircraft is
 * nearest to. From any of the other three it is less than a pixel of fence.
 */
const R = DECK_RADIUS;
const TOP = RISE;

const FENCE_RADIUS = 23; // m
const FENCE_COUNT = 40;
const FENCE_HEIGHT = 1.15; // m

const CONCRETE = '#3c3c39';
const STEEL = '#33383c';
const DARK = '#101214';
const AMBER = '#7d5a1e';
const RED = '#5a1712';
const WHITE = '#77797a';
/** On the deck itself: fresh, because it is what somebody a street away is looking for. */
const MARKING = '#cfd3d2';

/** m, clear of the deck so the netting never shows above its edge on the approach. */
const NET_REACH = 1.3;

function paintDeck(): CanvasTexture {
  const size = 1024; // px across the deck
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const m = size / (R * 2); // px per metre
  ctx.fillStyle = '#2a2d31';
  ctx.fillRect(0, 0, size, size);
  // Round, and no bigger than a hand: squares look like the pixels they are from the nose camera.
  const dab = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.6, x + y, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 9000; i++) {
    const shade = 34 + hash(i * 1.7) * 52;
    ctx.fillStyle = `rgb(${shade} ${shade} ${shade} / 22%)`;
    dab(hash(i * 2.3) * size, hash(i * 3.1) * size, 1 + hash(i) * 5);
  }
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgb(20 22 24 / 35%)';
  ctx.lineWidth = 3;
  for (let k = -3; k <= 3; k++) {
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
  ring(R - 0.35, 0.6, MARKING);
  ring(PAD_RADIUS, 0.85, SUN);
  ctx.fillStyle = MARKING;
  for (const x of [-1.55, 1.55]) ctx.fillRect((x - 0.42) * m, -2.7 * m, 0.84 * m, 5.4 * m);
  ctx.fillRect(-1.55 * m, -0.42 * m, 3.1 * m, 0.84 * m);
  // Worn through where skids land and boots walk; paint is never whole on a working deck.
  for (let i = 0; i < 4200; i++) {
    const a = hash(i * 1.9) * Math.PI * 2;
    const d = Math.sqrt(hash(i * 2.7)) * R * m;
    ctx.fillStyle = `rgb(30 32 34 / ${10 + hash(i * 3.3) * 45}%)`;
    dab(Math.cos(a) * d, Math.sin(a) * d, 0.6 + hash(i) ** 3 * 4);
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

const around = (count: number, work: (sin: number, cos: number, i: number) => void, phase = 0) => {
  for (let i = 0; i < count; i++) {
    const a = ((i + phase) / count) * Math.PI * 2;
    work(Math.sin(a), Math.cos(a), i);
  }
};

/** Deck edge, its girders and the plinth, at all four. */
function buildDecks() {
  const b = new MeshBuilder();
  for (const p of PADS) {
    b.within([p.x, p.elevation - RISE, p.z], [0, p.heading, 0], () => {
      b.add(new CylinderGeometry(R, R, 0.3, 48, 1, true).translate(0, TOP - 0.151, 0), WHITE);
      b.add(new CylinderGeometry(R, 3.4, 0.5, 32, 1, true).translate(0, TOP - 0.55, 0), STEEL);
      b.add(new CylinderGeometry(3.4, 3.7, TOP - 0.7, 28, 1, true).translate(0, (TOP - 0.7) / 2, 0), CONCRETE);
      around(14, (sin, cos) => {
        const foot = R - 1.1;
        b.tube([sin * foot, 0, cos * foot], [sin * foot, TOP - 0.3, cos * foot], 0.11, STEEL, 6);
        b.tube([sin * 3.6, 0.15, cos * 3.6], [sin * foot, TOP - 0.35, cos * foot], 0.05, STEEL, 4);
      }, 0.5);
    });
  }
  return b.build();
}

function buildCompound() {
  const b = new MeshBuilder();
  const ring = (radius: number, thick: number, y: number, paint: string, sides = 5) =>
    b.add(new TorusGeometry(radius, thick, sides, 48), paint, new Matrix4().makeRotationX(Math.PI / 2).setPosition(0, y, 0));

  // Safety netting: frames and three wires. A mesh infill would be all moiré at range.
  around(28, (sin, cos) => {
    const out = R + NET_REACH;
    b.tube([sin * R, TOP - 0.22, cos * R], [sin * out, TOP - 0.06, cos * out], 0.022, DARK, 4);
  });
  for (let i = 1; i <= 3; i++) ring(R + (NET_REACH * i) / 3, i === 3 ? 0.03 : 0.012, TOP - 0.22 + (0.16 * i) / 3, i === 3 ? AMBER : DARK, 4);

  // Lamp housings under the green sprites of CityLights, one each.
  around(24, (sin, cos) => b.box([0.14, 0.07, 0.14], [sin * (R - 0.02), TOP + 0.035, cos * (R - 0.02)], DARK));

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

  // The compound: fence posts with a rail, lamp posts, a windsock.
  around(FENCE_COUNT, (sin, cos) => {
    b.box([0.09, FENCE_HEIGHT, 0.09], [sin * FENCE_RADIUS, FENCE_HEIGHT / 2, cos * FENCE_RADIUS], STEEL);
  });
  for (const y of [0.45, 0.8, FENCE_HEIGHT]) ring(FENCE_RADIUS, y === FENCE_HEIGHT ? 0.035 : 0.015, y, STEEL, 4);
  around(LAMP_COUNT, (sin, cos) => {
    b.tube([sin * LAMP_RADIUS, 0, cos * LAMP_RADIUS], [sin * LAMP_RADIUS, 3.25, cos * LAMP_RADIUS], 0.11, STEEL, 7, 0.07);
    b.box([0.42, 0.18, 0.42], [sin * LAMP_RADIUS, 3.35, cos * LAMP_RADIUS], DARK);
  });
  b.within([8.2, 0, 9.4], [0, -0.7, 0], () => {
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

const DECKS: BufferGeometry = mergeGeometries(
  PADS.map((p) => new CircleGeometry(R, 64).rotateX(-Math.PI / 2).rotateY(p.heading + Math.PI).translate(p.x, p.elevation, p.z)),
);
const BEAMLIT = { world: true, head: BEAMS, uniforms: beamUniforms, glow: 'totalEmissiveRadiance += diffuseColor.rgb * beams(at, facing);' };
const DECK_PAINT = weather(new MeshStandardMaterial({ map: paintDeck(), roughness: 0.78 }), {
  scale: 3, stain: 0.5, gloss: 0.35, ...BEAMLIT,
  // Non-slip aggregate, finer than the texture. Close up in the hover it is what shows the deck
  // is moving under you; from where its grains are smaller than a pixel it is not there.
  // Under the markings it is painted for the hour, like the start screen: what is dark in the texture takes that colour.
  extra: `diffuseColor.rgb = mix(hue * (0.45 + 16.0 * diffuseColor.g), diffuseColor.rgb, smoothstep(0.09, 0.3, max(diffuseColor.r, diffuseColor.g)));
    diffuseColor.rgb *= 1.0 + 1.1 * (noise(at.xz * 46.0) - 0.5) * (1.0 - smoothstep(0.25, 0.9, length(fwidth(at.xz)) * 46.0));`,
  head: `${BEAMS}\n      uniform vec3 hue;`,
  uniforms: { ...beamUniforms, hue: atmosphere.side },
});
const STRUCTURE = buildDecks();
const COMPOUND = buildCompound();
const PAINT = weather(new MeshLambertMaterial({ vertexColors: true }), { scale: 4, stain: 0.7, ...BEAMLIT });

export function Helipad() {
  const compound = useRef<Group>(null);
  useEffect(() => useGame.getState().markReady('site'), []);
  useFrame(() => {
    const p = nearestPad(flight.pos.x, flight.pos.z);
    compound.current?.position.set(p.x, p.elevation - RISE, p.z);
    compound.current?.rotation.set(0, p.heading, 0);
  });
  return (
    <>
      <mesh geometry={DECKS} material={DECK_PAINT} />
      <mesh geometry={STRUCTURE} material={PAINT} />
      <group ref={compound}>
        <mesh geometry={COMPOUND} material={PAINT} />
      </group>
    </>
  );
}
