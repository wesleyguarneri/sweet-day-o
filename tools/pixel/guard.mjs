// The wolf guard: grey wolf in a red ceremonial tunic and a tall black fur
// hat. Same sheet layout as the fox (8 columns x 4 rows), but 16x28 frames to
// make room for the hat. Mirrored in src/characters/characterDefs.ts.

import { Img } from './canvas.mjs';

const W = 16;
const H = 28;

const PAL = {
  o: '#231a2a', // outline
  B: '#34303f', // fur hat
  b: '#575166',
  G: '#868c9c', // wolf fur
  g: '#c9ced8',
  h: '#a5abb9',
  p: '#d08a92',
  k: '#1c1620',
  w: '#ffffff',
  e: '#ffd84a', // eyes
  R: '#cf3238', // tunic
  r: '#96202e',
  y: '#f0bc3a', // brass
  W: '#f6f2ea', // belt & gloves
  K: '#2c2836', // trousers
};

// 24 rows of hat, head and body, drawn from frame row 1; feet at rows 25-26.
const DOWN = [
  '....oooooooo....',
  '...oBBbbBBBBo...',
  '..oBBbbBBBBBBo..',
  '..oBbBBBBBBBBo..',
  '..oBbBBBBBBBBo..',
  '..oBBBBBBBBBBo..',
  '.ooBBBBBBBBBBoo.',
  'oGoBBBBBBBBBBoGo',
  'oGpoBBBBBBBBopGo',
  '.oGGoooooooGGGo.',
  '.oGhGGGGGGGGhGo.',
  '.oGkkGGGGGGkkGo.',
  '.oGekGGGGGGkeGo.',
  '.oGGGggkkggGGGo.',
  '..oggggkkggggo..',
  '..oogwggggwgoo..',
  '..oyyyyyyyyyyo..',
  '..oRRRRyRRRRRo..',
  '.oRRRRRyRRRRRRo.',
  '.oRrRRRRRRRRrRo.',
  '.oWoWWWyyWWWoWo.',
  '..ooRRRyRRRRoo..',
  '..oRRRRRRRRRRo..',
  '..oKKKKooKKKKo..',
];

const UP = [
  '....oooooooo....',
  '...oBBBBBBBBo...',
  '..oBBbBBBBBBBo..',
  '..oBbBBBBBBBBo..',
  '..oBBBBBBBBBBo..',
  '..oBBBBBBBBBBo..',
  '.ooBBBBBBBBBBoo.',
  'oGoBBBBBBBBBBoGo',
  'oGGoBBBBBBBBoGGo',
  '.oGGBBBBBBBBGGo.',
  '.oGGGBBBBBBGGGo.',
  '.oGGGGGGGGGGGGo.',
  '.oGGGGGGGGGGGGo.',
  '.oGGhGGGGGGhGGo.',
  '..oGGhGGGGhGGo..',
  '..ooGGGGGGGGoo..',
  '..oyyyyyyyyyyo..',
  '..oRRRRRRRRRRo..',
  '.oRRRRRrRRRRRRo.',
  '.oRrRRRrRRRRrRo.',
  '.oWoWWWWWWWWoWo.',
  '..ooRRRrRRRRoo..',
  '..oRRRRrRRRRRo..',
  '..oKKKKooKKKKo..',
];

const RIGHT = [
  '....ooooooo.....',
  '...oBBbbBBBo....',
  '..oBBbbBBBBBo...',
  '..oBbBBBBBBBo...',
  '..oBbBBBBBBBo...',
  '..oBBBBBBBBBo...',
  '..oBBBBBBBBBo...',
  '..oBoGoBBBBBo...',
  '..oBoGGoBBBBo...',
  '..ooGpGooooooo..',
  '..oGGGGGGGkkGo..',
  '..oGGGGGGGekGooo',
  '..oGGhGGGGGGGGkk',
  '..oGhGGGggggggko',
  '...oGGGgggwgwoo.',
  '...ooGGGggooo...',
  '...oyyyyyyyo....',
  '...oRRRRRRRo....',
  '..oRRRrRRRRRo...',
  '..oRRRrRRRRRo...',
  '..oWWWrRWWyyo...',
  '..oRRoWWoRRRo...',
  '..oRRRooRRRRo...',
  '...oKKKoKKKo....',
];

const TAIL_SIDE = ['ooo..', 'oGGo.', 'ogGGo', '.ogGo', '..oo.'];
const TAIL_UP = ['.oo.', 'oGGo', 'oGGo', 'oggo', '.oo.'];

for (const [name, art] of Object.entries({ DOWN, UP, RIGHT })) {
  if (art.length !== 24 || art.some((r) => r.length !== W)) throw new Error(`guard ${name} art has the wrong size`);
}

function foot(img, x, y, kind) {
  if (kind === 'lift') img.paint(['okko'], PAL, x, y);
  else if (kind === 'long') img.paint(['okko', 'okko', '.oo.'], PAL, x, y - 1);
  else img.paint(['okko', '.oo.'], PAL, x, y);
}

function frame(img, ox, oy, dir, mode, f) {
  img.fillEllipse(ox + 8, oy + 26.6, 5.8, 1.7, '#1a2a1a50');
  const side = dir === 'right';
  const [a, b] = side ? [3, 7] : [3, 9];
  const passing = mode === 'walk' && f % 2 === 1;
  const lift = passing ? -1 : 0;
  let feet = [[a, 'ground'], [b, 'ground']];
  if (passing) feet = [[a, 'long'], [b, 'long']];
  else if (mode === 'walk' && side) feet = f === 0 ? [[a - 1, 'ground'], [b + 1, 'ground']] : [[a + 1, 'ground'], [b - 1, 'ground']];
  else if (mode === 'walk') feet = f === 0 ? [[a, 'ground'], [b, 'lift']] : [[a, 'lift'], [b, 'ground']];
  for (const [x, kind] of feet) foot(img, ox + x, oy + 25, kind);

  const sway = mode === 'walk' && f === 0 ? 1 : 0;
  if (side) img.paint(TAIL_SIDE, PAL, ox - sway, oy + 20 + lift);
  const art = side ? RIGHT : dir === 'up' ? UP : DOWN;
  const dip = mode === 'idle' && f === 1 ? 1 : 0;
  img.paint(art.slice(16), PAL, ox, oy + 17 + lift);
  img.paint(art.slice(0, 16), PAL, ox, oy + 1 + lift + dip);
  if (dir === 'up') img.paint(TAIL_UP, PAL, ox + 6 + sway, oy + 21 + lift);
}

export function buildGuardSheet() {
  const sheet = new Img(W * 8, H * 4);
  const right = new Img(W * 8, H);
  for (let i = 0; i < 8; i++) {
    const mode = i < 4 ? 'idle' : 'walk';
    frame(sheet, i * W, 0, 'down', mode, i % 4);
    frame(sheet, i * W, H, 'up', mode, i % 4);
    frame(right, i * W, 0, 'right', mode, i % 4);
  }
  for (let i = 0; i < 8; i++) {
    const cell = { sx: i * W, sy: 0, sw: W, sh: H };
    sheet.blit(right, i * W, H * 2, { ...cell, flipX: true });
    sheet.blit(right, i * W, H * 3, cell);
  }
  return sheet;
}

/** Head only, for the HUD (9x9, scaled-down likeness). */
export function guardIcon() {
  const img = new Img(9, 9);
  img.paint(
    ['.ooooooo.', '.oBbBBBo.', '.oBBBBBo.', 'ooBBBBBoo', 'oGoooooGo', 'oGeGGGeGo', '.oGgkgGo.', '..ogggo..', '...ooo...'],
    PAL,
  );
  return img;
}
