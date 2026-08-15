/**
 * Turns a raw Sketchfab glTF download in `assets-src/` into a shippable .glb in
 * `public/models/`.
 *
 * Textures are converted with sharp here rather than by `gltf-transform
 * optimize --texture-compress`, because that path routes palette PNGs through
 * libvips and dies with "colourspace: parameter space not set". Forcing sRGB on
 * the way in fixes it, and it costs one pass over the texture folder.
 *
 * Usage: node scripts/build-models.mjs <name> [maxTextureSize]
 *   node scripts/build-models.mjs ec135 1024
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import sharp from 'sharp';

const [name, sizeArg] = process.argv.slice(2);
if (!name) {
  console.error('usage: node scripts/build-models.mjs <name> [maxTextureSize]');
  process.exit(1);
}
const MAX_TEXTURE = Number(sizeArg ?? 1024);

const src = join('assets-src', name, 'x');
const work = join('assets-src', name, 'work');
const out = join('public', 'models', `${name}.glb`);

rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, 'textures'), { recursive: true });

// Normal maps and metallic-roughness carry data, not colour: webp's chroma
// subsampling smears them, so they get lossless treatment.
const isDataMap = (file) => /normal|metallicRoughness/i.test(file);

const renamed = new Map();
for (const file of readdirSync(join(src, 'textures'))) {
  const webp = `${basename(file, extname(file))}.webp`;
  await sharp(join(src, 'textures', file))
    .toColourspace('srgb')
    .resize(MAX_TEXTURE, MAX_TEXTURE, { fit: 'inside', withoutEnlargement: true })
    .webp(isDataMap(file) ? { lossless: true } : { quality: 85 })
    .toFile(join(work, 'textures', webp));
  renamed.set(`textures/${file}`, `textures/${webp}`);
}

const gltf = JSON.parse(readFileSync(join(src, 'scene.gltf'), 'utf8'));
for (const image of gltf.images ?? []) {
  const next = renamed.get(decodeURIComponent(image.uri));
  if (next) {
    image.uri = next;
    image.mimeType = 'image/webp';
  }
}
writeFileSync(join(work, 'scene.gltf'), JSON.stringify(gltf));
writeFileSync(join(work, 'scene.bin'), readFileSync(join(src, 'scene.bin')));

mkdirSync(join('public', 'models'), { recursive: true });
// prune/dedup first so Draco never spends time on geometry nobody references.
for (const step of ['prune', 'dedup', 'weld']) {
  execFileSync('npx', ['--no-install', 'gltf-transform', step, join(work, 'scene.gltf'), join(work, 'scene.gltf')], {
    stdio: 'inherit',
    shell: true,
  });
}
execFileSync(
  'npx',
  ['--no-install', 'gltf-transform', 'draco', join(work, 'scene.gltf'), out, '--quantize-position', '14'],
  { stdio: 'inherit', shell: true },
);

rmSync(work, { recursive: true, force: true });
console.log(`\n${out} written`);
