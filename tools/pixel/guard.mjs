// The wolf guard: grey wolf in a red ceremonial tunic and a tall black fur
// hat. 8 columns (idle 0-3, walk 0-3) x 8 rows (down, up, left, right, down-left,
// down-right, up-left, up-right) of 16x28 frames, to make room for the hat. Mirrored in src/characters/characterDefs.ts.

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

const DOWN_RIGHT = [
  '....oooooooo....',
  '...oBBbbBBBBo...',
  '..oBBbbBBBBBBo..',
  '..oBbBBBBBBBBo..',
  '..oBbBBBBBBBBo..',
  '..oBBBBBBBBBBo..',
  '.ooBBBBBBBBBBo..',
  '.oGoBBBBBBBBBoo.',
  '.oGpoBBBBBBBoGo.',
  '..oGGoooooooGGo.',
  '..oGGhGGGGGhGGo.',
  '..oGGkkGGGGkkGo.',
  '..oGGekGGGGekGo.',
  '..oGGGggGkkggGo.',
  '...oGggggkkgggo.',
  '...oogwgggwgoo..',
  '..oyyyyyyyyyyo..',
  '..oRRRRRRyRRRo..',
  '.oRRRRRRRyRRRo..',
  '.oRrRRRRRRRrRo..',
  '.oWoWWWWyyWoWo..',
  '..ooRRRRRyRoo...',
  '..oRRRRRRRRRo...',
  '..oKKKKooKKKo...',
];

const UP_RIGHT = [
  '....oooooooo....',
  '...oBBBBBBBBo...',
  '..oBBbBBBBBBBo..',
  '..oBbBBBBBBBBo..',
  '..oBBBBBBBBBBo..',
  '..oBBBBBBBBBBo..',
  '..oBBBBBBBBBBoo.',
  '.oGoBBBBBBBBBoGo',
  '.oGGoBBBBBBBoGo.',
  '..oGGBBBBBBBGGo.',
  '..oGGGBBBBBGGGo.',
  '..oGGGGGGGGGkGo.',
  '..oGGGGGGGGGGgoo',
  '..oGGhGGGGGGgggk',
  '...oGGhGGGGGggo.',
  '...ooGGGGGGGoo..',
  '..oyyyyyyyyyyo..',
  '..oRRRRRRRRRRo..',
  '.oRRRRRRrRRRRo..',
  '.oRrRRRRrRRrRo..',
  '.oWoWWWWWWWoWo..',
  '..ooRRRRrRRoo...',
  '..oRRRRRrRRRo...',
  '..oKKKKooKKKo...',
];

const VIEWS = { down: DOWN, up: UP, right: RIGHT, 'down-right': DOWN_RIGHT, 'up-right': UP_RIGHT };

const TAIL_SIDE = ['ooo..', 'oGGo.', 'ogGGo', '.ogGo', '..oo.'];
const TAIL_UP = ['.oo.', 'oGGo', 'oGGo', 'oggo', '.oo.'];

for (const [name, art] of Object.entries(VIEWS)) {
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
  const diagonal = dir.endsWith('-right');
  const [a, b] = side ? [3, 7] : diagonal ? [3, 8] : [3, 9];
  const passing = mode === 'walk' && f % 2 === 1;
  const lift = passing ? -1 : 0;
  let feet = [[a, 'ground'], [b, 'ground']];
  if (passing) feet = [[a, 'long'], [b, 'long']];
  else if (mode === 'walk' && side) feet = f === 0 ? [[a - 1, 'ground'], [b + 1, 'ground']] : [[a + 1, 'ground'], [b - 1, 'ground']];
  else if (mode === 'walk' && diagonal) feet = f === 0 ? [[a - 1, 'lift'], [b + 1, 'ground']] : [[a + 1, 'ground'], [b - 1, 'lift']];
  else if (mode === 'walk') feet = f === 0 ? [[a, 'ground'], [b, 'lift']] : [[a, 'lift'], [b, 'ground']];
  for (const [x, kind] of feet) foot(img, ox + x, oy + 25, kind);

  const sway = mode === 'walk' && f === 0 ? 1 : 0;
  if (side) img.paint(TAIL_SIDE, PAL, ox - sway, oy + 20 + lift);
  if (dir === 'down-right') img.paint(TAIL_SIDE, PAL, ox - 1 - sway, oy + 20 + lift);
  const art = VIEWS[dir];
  const dip = mode === 'idle' && f === 1 ? 1 : 0;
  img.paint(art.slice(16), PAL, ox, oy + 17 + lift);
  img.paint(art.slice(0, 16), PAL, ox, oy + 1 + lift + dip);
  if (dir === 'up') img.paint(TAIL_UP, PAL, ox + 6 + sway, oy + 21 + lift);
  if (dir === 'up-right') img.paint(TAIL_UP, PAL, ox + 3 - sway, oy + 21 + lift);
}

export function buildGuardSheet() {
  const sheet = new Img(W * 8, H * 8);
  for (let i = 0; i < 8; i++) {
    const put = (dir, row, flipX = false) => {
      const cell = new Img(W, H);
      frame(cell, 0, 0, dir, i < 4 ? 'idle' : 'walk', i % 4);
      sheet.blit(cell, i * W, row * H, { flipX });
    };
    put('down', 0);
    put('up', 1);
    put('right', 2, true);
    put('right', 3);
    put('down-right', 4, true);
    put('down-right', 5);
    put('up-right', 6, true);
    put('up-right', 7);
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
