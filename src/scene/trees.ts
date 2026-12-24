import { CanvasTexture, SRGBColorSpace, Vector3 } from 'three';
import { hash, hex, type MeshBuilder } from './meshKit';

/**
 * Trees as pictures of trees. Four are grown branch by branch onto one texture at start-up,
 * then stood in the world as crossed cards. At the distances a tree is seen from here,
 * leaves against the sky are what the eye checks, and no affordable mesh has any.
 */
const KINDS = 4;
const W = 256; // px, one tree
const H = 512; // px
const TALL = 11; // m
const WIDE = TALL * (W / H);

let seed = 1;
const rnd = () => hash((seed += 1.37));

function leaves(ctx: CanvasRenderingContext2D, x: number, y: number, spread: number, count: number, top: number): void {
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * spread;
    const py = y + Math.sin(a) * r * 0.8;
    // Sky light comes from above: the crown is paler than the underside.
    const light = 48 + 52 * Math.max(0, 1 - (py - top) / (H * 0.6)) * (0.6 + 0.6 * rnd()) + 10 * rnd();
    ctx.fillStyle = `rgb(${light * 0.92} ${light * 1.06} ${light * 0.66})`;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r, py, 1.3 + rnd() * 1.7, 0.9 + rnd() * 1.1, rnd() * 3.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Limbs first, then foliage in clumps filling a crown outline. Leaves hung only on branch
 * tips leave a hollow underneath, and every tree comes out an umbrella.
 */
function broadleaf(ctx: CanvasRenderingContext2D, crownTop: number, crownBase: number, reach: number, bare: number): void {
  const limb = (x: number, y: number, angle: number, length: number, width: number, depth: number): void => {
    const ex = Math.min(Math.max(x + Math.sin(angle) * length, 16), W - 16);
    const ey = Math.max(y - Math.cos(angle) * length, crownTop + 8);
    ctx.strokeStyle = `rgb(${44 + depth * 3} ${38 + depth * 3} ${33 + depth * 2})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    if (depth === 0) return;
    for (let i = 0; i < 3; i++) {
      limb(ex, ey, angle * 0.6 + (i - 1) * 0.5 + (rnd() - 0.5) * 0.5, length * (0.62 + rnd() * 0.25), width * 0.6, depth - 1);
    }
  };
  limb(W / 2, H, (rnd() - 0.5) * 0.1, H - crownBase + 26, 13, 5);
  const middle = (crownTop + crownBase) / 2;
  const half = (crownBase - crownTop) / 2;
  // From the back, dark, to the front, lit.
  const clumps = Math.round(75 * (1 - bare));
  for (let i = 0; i < clumps; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * 0.88;
    const wide = Math.sin(a) > 0 ? 0.85 : 1; // narrower below the middle
    leaves(ctx, W / 2 + Math.cos(a) * r * reach * wide, middle + Math.sin(a) * r * half, 13 + rnd() * 15, 95, crownTop);
  }
}

function conifer(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = 'rgb(38 32 27)';
  ctx.fillRect(W / 2 - 3, H * 0.1, 6, H * 0.9);
  for (let y = 18; y < H * 0.9; y += 3.2) {
    const t = y / (H * 0.9);
    const reach = (8 + t * (W * 0.42)) * (0.65 + 0.35 * Math.abs(Math.sin(y * 0.11))) * (0.75 + 0.25 * rnd());
    for (const side of [-1, 1]) {
      for (let k = 0; k < 1; k += 0.05) {
        const x = W / 2 + side * reach * k;
        const drop = y + k * k * 22 + rnd() * 5;
        const light = 40 + 40 * (1 - t) + 16 * rnd() * k;
        ctx.strokeStyle = `rgb(${light * 0.75} ${light} ${light * 0.76})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, drop);
        ctx.lineTo(x + side * (5 + rnd() * 6), drop + 3 + rnd() * 8);
        ctx.stroke();
      }
    }
  }
}

export function paintTrees(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = W * KINDS;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  ctx.lineCap = 'round';
  for (let kind = 0; kind < KINDS; kind++) {
    seed = 40 + kind * 101;
    ctx.save();
    ctx.translate(kind * W, 0);
    ctx.beginPath();
    ctx.rect(2, 0, W - 4, H);
    ctx.clip();
    if (kind === 1) conifer(ctx);
    else if (kind === 0) broadleaf(ctx, 40, 430, 112, 0);
    else if (kind === 2) broadleaf(ctx, 60, 400, 100, 0.8);
    else broadleaf(ctx, 12, 465, 72, 0); // tall and narrow
    ctx.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Three crossed cards, each drawn from both sides so that both are lit from above. */
export function addTree(b: MeshBuilder, uv: number[], n: number): void {
  // Mostly the two full crowns: a wood of bare trees reads as a dead one.
  const kind = [0, 1, 3, 0, 1, 3, 2][Math.floor(hash(n * 3.1) * 7)];
  const tint = hex(['#ffffff', '#d8d2c0', '#c3cfc4'][Math.floor(hash(n * 5.7) * 3)]);
  const paint = () => tint;
  const up = [0, 1, 2, 3].map(() => new Vector3(0, 1, 0));
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    const x = (Math.cos(a) * WIDE) / 2;
    const z = (Math.sin(a) * WIDE) / 2;
    const card = [new Vector3(-x, -0.1, -z), new Vector3(x, -0.1, z), new Vector3(x, TALL, z), new Vector3(-x, TALL, -z)];
    const [u0, u1] = [kind / KINDS, (kind + 1) / KINDS];
    b.quad(card, paint, up);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
    b.quad([card[1], card[0], card[3], card[2]], paint, up);
    uv.push(u1, 0, u0, 0, u0, 1, u1, 1);
  }
}
