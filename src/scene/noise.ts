import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGFormat } from 'three';
import { hash } from './meshKit';

/**
 * Smooth noise, worked out once instead of in every pixel. The ground and sky fill most
 * of the screen and read it several times each; hashing it on the spot was a third of the
 * cost of a frame on integrated graphics. The mip chain also fades it with distance, where
 * computed noise would shimmer.
 *
 * Two unrelated fields, one per channel: whatever needs a pair gets it from one read.
 */
const CELLS = 128; // before it repeats
const TEXELS = 4; // per cell, enough that linear filtering between them reads as a curve
const SIZE = CELLS * TEXELS;

function field(seed: number, data: Uint8Array, channel: number): void {
  const lattice = new Float32Array(CELLS * CELLS);
  for (let i = 0; i < lattice.length; i++) lattice[i] = hash(i * 0.731 + seed);
  const at = (x: number, y: number) => lattice[(y % CELLS) * CELLS + (x % CELLS)];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [i, j] = [Math.floor(x / TEXELS), Math.floor(y / TEXELS)];
      const ease = (t: number) => t * t * (3 - 2 * t);
      const u = ease((x % TEXELS) / TEXELS);
      const v = ease((y % TEXELS) / TEXELS);
      const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
      const bottom = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
      data[(y * SIZE + x) * 2 + channel] = (top * (1 - v) + bottom * v) * 255;
    }
  }
}

function bake(): DataTexture {
  const data = new Uint8Array(SIZE * SIZE * 2);
  field(5, data, 0);
  field(811, data, 1);
  const texture = new DataTexture(data, SIZE, SIZE, RGFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

export const noiseMap = { value: bake() };

export const NOISE = /* glsl */ `
  uniform sampler2D noiseMap;
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float noise(vec2 p) {
    return texture2D(noiseMap, p / ${CELLS.toFixed(1)}).r;
  }
  vec2 noise2(vec2 p) {
    return texture2D(noiseMap, p / ${CELLS.toFixed(1)}).rg;
  }
`;
