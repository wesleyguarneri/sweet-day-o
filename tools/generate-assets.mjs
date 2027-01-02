#!/usr/bin/env node
// Generates every Sweet Day-O pixel-art asset into public/assets/.
//   npm run assets                → write assets
//   npm run assets -- --preview D → also write 4x-scaled previews into D
//
// All artwork is original and produced procedurally / from ASCII pixel art in
// tools/pixel/. Re-running is deterministic.

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodePng } from './pixel/png.mjs';
import { Img } from './pixel/canvas.mjs';
import { buildTileset } from './pixel/tiles.mjs';
import { buildObjectSprites, packAtlas, dropIcon, pickUpIcon, shakeIcon } from './pixel/objects.mjs';
import { buildFoxSheet, foxFace } from './pixel/fox.mjs';
import { buildBasketSheet } from './pixel/basket.mjs';
import { buildTiredSheet } from './pixel/tired.mjs';
import { buildGuardSheet } from './pixel/guard.mjs';
import { buildUiSprites, menuIcon, soundIcon } from './pixel/ui.mjs';
import { PLAYER_COLORS } from './pixel/palette.mjs';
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

console.log('Generating Sweet Day-O assets →', outDir);

const tiles = buildTileset();
save('tiles.png', tiles.image);
preview('tiles.png', tiles.preview);

const atlas = packAtlas({ ...buildObjectSprites(), ...buildUiSprites() }, 'objects.png');
save('objects.png', atlas.image);
writeFileSync(join(outDir, 'objects.json'), JSON.stringify(atlas.json, null, 1));
console.log(`  objects.json     ${Object.keys(atlas.json.frames).length} frames`);
preview('objects.png', atlas.image, 3);

// One fox sheet per player colour: fox_1.png … fox_4.png.
rmSync(join(outDir, 'fox.png'), { force: true }); // pre-Phase-2 single sheet
PLAYER_COLORS.forEach((color, i) => {
  const fox = buildFoxSheet(color);
  save(`fox_${i + 1}.png`, fox);
  if (i === 0) preview('fox.png', fox, 6);
});

const basket = buildBasketSheet();
save('basket.png', basket);
preview('basket.png', basket, 2);

const tired = buildTiredSheet();
save('tired.png', tired);
preview('tired.png', tired, 4);

const guard = buildGuardSheet();
save('guard.png', guard);
preview('guard.png', guard, 6);

for (const [name, icon] of [['action_shake.png', shakeIcon()], ['action_pickup.png', pickUpIcon()], ['action_drop.png', dropIcon()], ['menu.png', menuIcon()], ['sound_on.png', soundIcon(true)], ['sound_off.png', soundIcon(false)]]) {
  save(name, icon);
  preview(name, icon, 8, '#4b5a42');
}

const logo = buildLogo();
save('logo.png', logo);
preview('logo.png', logo, 4, '#3f8c3c');

// Browser tab icon, and the home screen icon on phones (which needs a background).
const face = foxFace();
save('favicon.png', face.scaled(4));
const home = new Img(18, 18);
home.fillRect(0, 0, 18, 18, '#6bbd4e');
home.blit(face, 1, 1);
save('home_icon.png', home.scaled(10));
