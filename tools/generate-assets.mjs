#!/usr/bin/env node
// Generates every Sweet Day O pixel-art asset into public/assets/.
//   npm run assets                → write assets
//   npm run assets -- --preview D → also write 4x-scaled previews into D
//
// All artwork is original and produced procedurally / from ASCII pixel art in
// tools/pixel/. Re-running is deterministic.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from './pixel/png.mjs';
import { Img } from './pixel/canvas.mjs';
import { buildTileset } from './pixel/tiles.mjs';
import { buildObjectSprites, packAtlas } from './pixel/objects.mjs';
import { buildFoxSheet } from './pixel/fox.mjs';
import { buildLogo } from './pixel/logo.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'assets');
mkdirSync(outDir, { recursive: true });

const previewIdx = process.argv.indexOf('--preview');
const previewDir = previewIdx > 0 ? resolve(process.argv[previewIdx + 1]) : null;
if (previewDir) mkdirSync(previewDir, { recursive: true });

function save(name, img) {
  writeFileSync(join(outDir, name), encodePng(img.w, img.h, img.data));
  console.log(`  ${name.padEnd(16)} ${img.w}x${img.h}`);
}

function preview(name, img, scale = 4, bg = '#6bbd4e') {
  if (!previewDir) return;
  const b = new Img(img.w, img.h);
  b.fillRect(0, 0, b.w, b.h, bg);
  b.blit(img, 0, 0);
  const s = b.scaled(scale);
  writeFileSync(join(previewDir, name), encodePng(s.w, s.h, s.data));
}

console.log('Generating Sweet Day O assets →', outDir);

const tiles = buildTileset();
save('tiles.png', tiles.image);
preview('tiles.png', tiles.preview);

const atlas = packAtlas(buildObjectSprites(), 'objects.png');
save('objects.png', atlas.image);
writeFileSync(join(outDir, 'objects.json'), JSON.stringify(atlas.json, null, 1));
console.log(`  objects.json     ${Object.keys(atlas.json.frames).length} frames`);
preview('objects.png', atlas.image, 3);

const fox = buildFoxSheet();
save('fox.png', fox);
preview('fox.png', fox, 6);

const logo = buildLogo();
save('logo.png', logo);
preview('logo.png', logo, 4, '#3f8c3c');
