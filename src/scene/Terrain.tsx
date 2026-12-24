import { useEffect } from 'react';
import { Color, ConeGeometry, Float32BufferAttribute, MeshLambertMaterial, Vector3, type BufferGeometry } from 'three';
import { PAD_CONDITIONS } from '../sim/conditions';
import { useGame } from '../store/useGame';
import { hash, MeshBuilder, type Paint } from './meshKit';
import { PadLights } from './PadLights';
import { lit, weather } from './surface';
import { HOUSE_D, HOUSE_W, layoutFor } from './terrainParts';
import { addTree, paintTrees } from './trees';

/**
 * Houses and trees around the pads, generated. Each pad's whole surroundings are two meshes:
 * two draw calls, where separate models were thirty.
 *
 * All four exist from start-up and only one is visible. Building or uploading one during
 * the cruise would be a stall in the middle of it.
 */

const WALLS = ['#5d574c', '#4c463d', '#54433a', '#57564f'];
const ROOFS = ['#2c2220', '#232527', '#2a2321', '#26231f'];
const TIMBER = '#2e2620';
const TRIM = '#3b3934';
const DARK_PANE = '#0b0f13';
const LIT_PANE = lit('#ffb35c', 0.9);

/** A pitched roof over a w by d footprint, ridge along x, and the walls that close it. */
function gable(b: MeshBuilder, w: number, d: number, eaves: number, rise: number, roof: string, wall: string): void {
  const over = 0.45;
  const slope = Math.atan2(rise, d / 2);
  const run = Math.hypot(rise, d / 2) + over;
  for (const side of [-1, 1]) {
    const mid = (run / 2) * Math.cos(slope);
    b.box([w + over * 2, 0.16, run], [0, eaves + rise + 0.08 - (run / 2) * Math.sin(slope), side * mid], roof, [side * slope, 0, 0]);
    const x = (side * w) / 2;
    const front = new Vector3(x, eaves, (side * d) / 2);
    const back = new Vector3(x, eaves, (-side * d) / 2);
    const apex = new Vector3(x, eaves + rise, 0);
    b.quad([front, back, apex, apex], wall);
  }
}

function opening(b: MeshBuilder, x: number, y: number, z: number, w: number, h: number, fill: Paint): void {
  const out = Math.sign(z);
  b.box([w + 0.2, h + 0.2, 0.06], [x, y, z], TRIM);
  b.box([w, h, 0.06], [x, y, z + out * 0.03], fill);
}

function house(b: MeshBuilder, seed: number): void {
  const wall = WALLS[Math.floor(hash(seed) * WALLS.length)];
  const roof = ROOFS[Math.floor(hash(seed + 1) * ROOFS.length)];
  const [w, d, tall] = [HOUSE_W, HOUSE_D, hash(seed + 2) > 0.5 ? 5 : 3];
  b.box([w, tall, d], [0, tall / 2, 0], wall);
  b.box([w + 0.12, 0.5, d + 0.12], [0, 0.25, 0], '#3d3a35');
  gable(b, w, d, tall, 2.4, roof, wall);
  b.box([0.8, 2.2, 0.8], [w * 0.3, tall + 2.1, 0.5], '#3a2a24');
  for (const z of [-d / 2, d / 2]) {
    for (const x of [-3, 3]) for (let y = 1.6; y < tall; y += 2.3) {
      opening(b, x, y, z, 1.2, 1.2, hash(seed + x * 1.3 + y * 7 + z) > 0.45 ? LIT_PANE : DARK_PANE);
    };
  }
  opening(b, 0, 1.05, -d / 2, 1, 2, '#1d2320');
  // Lower wing off one end, on alternate sides.
  const side = hash(seed + 3) > 0.5 ? 1 : -1;
  b.within([side * (w / 2 + 1.7), 0, 0.6], [0, 0, 0], () => {
    b.box([3.4, 2.4, 4.6], [0, 1.2, 0], wall);
    gable(b, 3.4, 4.6, 2.4, 1.3, roof, wall);
    opening(b, 0, 1.4, -2.3, 1.1, 1, LIT_PANE);
  });
}

function barn(b: MeshBuilder, seed: number): void {
  const wall = hash(seed) > 0.5 ? TIMBER : '#33201b';
  b.box([13, 4.2, 8], [0, 2.1, 0], wall);
  gable(b, 13, 8, 4.2, 3, '#2b2f32', wall);
  opening(b, 0, 1.7, -4, 3.4, 3.3, '#0d0b0a');
  b.add(new ConeGeometry(1.75, 1.3, 14).translate(9, 7.4, 1), '#43484b');
  b.tube([9, 0, 1], [9, 6.8, 1], 1.6, '#4d5153', 14);
}

function build(pad: number): { solid: BufferGeometry; trees: BufferGeometry } {
  const { buildings, trees } = layoutFor(pad);
  const solid = new MeshBuilder();
  const cards = new MeshBuilder();
  const uv: number[] = [];
  buildings.forEach((at, i) =>
    solid.within([at.x, 0, at.z], [0, at.rotY, 0], () => (at.kind === 'barn' ? barn : house)(solid, pad * 50 + i * 7), at.scale),
  );
  trees.forEach((at, i) =>
    cards.within([at.x, 0, at.z], [0, at.rotY, 0], () => addTree(cards, uv, pad * 900 + i), at.scale),
  );
  const leafy = cards.build();
  leafy.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return { solid: solid.build(), trees: leafy };
}

const SURROUNDINGS = PAD_CONDITIONS.map((_, pad) => build(pad));
const MASONRY = weather(new MeshLambertMaterial({ vertexColors: true }), { scale: 1.6, stain: 0.75 });
/** Leaves pass light as well as catch it, so they are brighter than their paint. */
const FOLIAGE = new MeshLambertMaterial({ color: new Color(2.6, 2.6, 2.6), vertexColors: true, map: paintTrees(), alphaTest: 0.4 });

export function Terrain() {
  const pad = useGame((s) => s.pad);
  useEffect(() => useGame.getState().markReady('terrain'), []);

  return (
    <>
      {SURROUNDINGS.map((geometry, i) => (
        <group key={i} visible={i === pad}>
          <mesh geometry={geometry.solid} material={MASONRY} />
          <mesh geometry={geometry.trees} material={FOLIAGE} />
        </group>
      ))}
      <PadLights pad={pad} />
    </>
  );
}
