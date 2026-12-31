// "Pip" — the original fox-cub character for Sweet Day-O.
// Spritesheet: 16x20 frames, 8 columns (idle 0-3, walk 0-3) x 4 rows
// (down, up, left, right). Mirrored in src/characters/characterDefs.ts.

import { Img } from './canvas.mjs';

export const FRAME_W = 16;
export const FRAME_H = 20;
export const DIRECTIONS = ['down', 'up', 'left', 'right'];

export const SCARF_TEAL = { s: '#3cc0b4', S: '#238a86' };

function palette(scarf = SCARF_TEAL) {
  return {
    o: '#3a2030',
    O: '#ee8236',
    r: '#c65a24',
    h: '#fbaa60',
    c: '#fff3dc',
    C: '#e6c9a2',
    k: '#2a1a22',
    w: '#ffffff',
    p: '#f39aa3',
    b: '#6a3a2a',
    s: scarf.s,
    S: scarf.S,
  };
}

// --- base art -------------------------------------------------------------------
// Rows 0..16 are head + body; feet are drawn procedurally at rows 17-18.

const DOWN_BODY = [
  '..oo........oo..',
  '.oOOo......oOOo.',
  '.oOpOo....oOpOo.',
  '.oOppOooooOppOo.',
  '.oOOOOhhhhOOOOo.',
  '.oOOOOOOOOOOOOo.',
  '.oOOwkOOOOwkOOo.',
  '.oOOkkOOOOkkOOo.',
  'oOcccOOkkOOcccOo',
  '.occpccccccpcco.',
  '..oCccccccccCo..',
  '..osssssssssso..',
  '..oOSsOccccOOo..',
  '.orOSSOccccOOro.',
  '.orOOOccccccOro.',
  '.obrOOccccOOrbo.',
  '..ooOOOOOOOOoo..',
];
const DOWN_TAIL = [
  // drawn behind the body, peeking out on the right
  '..............oo',
  '.............oOo',
  '.............oOo',
  '.............oco',
  '..............o.',
];
const DOWN_TAIL_Y = 11;
const DOWN_EYES = { rows: [6, 7], cols: [4, 5, 10, 11] };

const UP_BODY = [
  '..oo........oo..',
  '.oOOo......oOOo.',
  '.oOrOo....oOrOo.',
  '.oOrrOooooOrrOo.',
  '.oOOOOhhhhOOOOo.',
  '.oOOOOOhhOOOOOo.',
  '.oOOOOOOOOOOOOo.',
  '.oOOOOOOOOOOOOo.',
  'oOOOOOOOOOOOOOOo',
  '.orOOOOOOOOOOro.',
  '..orrOOOOOOrro..',
  '..osssssssssso..',
  '..oOOOOSsOOOOo..',
  '.orOOOOSSOOOOro.',
  '.orOOOOOOOOOOro.',
  '.obrOOOOOOOOrbo.',
  '..ooOOOOOOOOoo..',
];
const UP_TAIL = [
  // drawn in front of the body (we see the fox's back)
  '......oooo......',
  '.....oOhhOo.....',
  '.....oOOOOo.....',
  '.....oOOOro.....',
  '.....occcCo.....',
  '......occo......',
  '.......oo.......',
];
const UP_TAIL_Y = 11;

const SIDE_BODY = [
  // facing right
  '................',
  '......oo..oo....',
  '.....oOpooOpo...',
  '.....oOOOOOOo...',
  '....oOOhhhOOOo..',
  '...oOOOOOOOOOo..',
  '...oOOOOOOwkOOo.',
  '...oOOOOOOkkOOOo',
  '...oOOOOOcccccko',
  '....oOOcpccccoo.',
  '.....ocCccCoo...',
  '.....osssssso...',
  '...oOOSSOOccOo..',
  '..oOOOSrOOcccOo.',
  '..oOOOOrOOcccOo.',
  '..oOOOObOOOccOo.',
  '...ooOOOOOOOOo..',
];
const SIDE_TAIL = [
  // drawn behind the body, sweeping left
  'oo......',
  'ocoo....',
  'occOo...',
  'oOOOOo..',
  '.oOOOo..',
  '..ooo...',
];
const SIDE_TAIL_Y = 10;
const SIDE_EYES = { rows: [6, 7], cols: [10, 11] };

// --- frame composition --------------------------------------------------------

function blink(rows, eyes) {
  const out = rows.slice();
  const [top, bottom] = eyes.rows;
  for (const c of eyes.cols) {
    out[top] = out[top].slice(0, c) + 'O' + out[top].slice(c + 1);
    out[bottom] = out[bottom].slice(0, c) + 'k' + out[bottom].slice(c + 1);
  }
  return out;
}

function drawShadow(img, ox, oy) {
  img.fillEllipse(ox + 8, oy + 18.6, 5.6, 1.7, '#1a2a1a50');
}

/** Draw a foot. kind: 'ground' (2 rows), 'long' (3 rows, body raised), 'lift' (1 row). */
function drawFoot(img, x, y, kind, pal) {
  if (kind === 'lift') {
    img.paint(['.oo.'], pal, x, y);
    return;
  }
  if (kind === 'long') {
    img.paint(['obbo', 'obbo', '.oo.'], pal, x, y - 1);
    return;
  }
  img.paint(['obbo', '.oo.'], pal, x, y);
}

// For front/back: foot x positions. For side: back leg and front leg.
const FEET = {
  down: [3, 9],
  up: [3, 9],
  side: [4, 9],
};

/**
 * Compose one frame.
 * @param dir 'down' | 'up' | 'right'
 * @param mode 'idle' | 'walk'
 * @param f frame index 0..3
 */
function composeFrame(img, ox, oy, dir, mode, f, pal) {
  drawShadow(img, ox, oy);
  let bodyDy = 0;
  let tailDx = 0;
  let feet;
  const [a, b] = dir === 'right' ? FEET.side : FEET[dir];

  if (mode === 'idle') {
    feet = [
      [a, 'ground'],
      [b, 'ground'],
    ];
    tailDx = f === 1 || f === 2 ? (dir === 'right' ? -1 : 1) : 0;
  } else {
    // walk cycle: step, pass (raised), opposite step, pass (raised)
    if (f === 1 || f === 3) {
      bodyDy = -1;
      feet = [
        [a, 'long'],
        [b, 'long'],
      ];
    } else if (dir === 'right') {
      const s = f === 0 ? 1 : -1;
      feet = [
        [a - s, 'ground'],
        [b + s, 'ground'],
      ];
    } else {
      feet = f === 0 ? [[a, 'ground'], [b, 'lift']] : [[a, 'lift'], [b, 'ground']];
    }
    tailDx = f === 0 ? 1 : f === 2 ? -1 : 0;
    if (dir === 'right') tailDx = f === 0 ? -1 : f === 2 ? 1 : 0;
  }

  // Feet first (body overlaps their top).
  for (const [x, kind] of feet) drawFoot(img, ox + x, oy + 17, kind, pal);

  let body = dir === 'down' ? DOWN_BODY : dir === 'up' ? UP_BODY : SIDE_BODY;
  if (mode === 'idle' && f === 3 && dir === 'down') body = blink(body, DOWN_EYES);
  if (mode === 'idle' && f === 3 && dir === 'right') body = blink(body, SIDE_EYES);
  // Idle "breath": the head dips by a pixel on frame 1.
  const headDip = mode === 'idle' && f === 1 ? 1 : 0;

  if (dir === 'down') img.paint(DOWN_TAIL, pal, ox + tailDx, oy + DOWN_TAIL_Y + bodyDy);
  if (dir === 'right') img.paint(SIDE_TAIL, pal, ox + tailDx, oy + SIDE_TAIL_Y + bodyDy);

  // Body (rows 11+) then head (rows 0-10) so a dipping head overlaps the scarf.
  img.paint(body.slice(11), pal, ox, oy + 11 + bodyDy);
  img.paint(body.slice(0, 11), pal, ox, oy + bodyDy + headDip);

  if (dir === 'up') img.paint(UP_TAIL, pal, ox + tailDx, oy + UP_TAIL_Y + bodyDy);
}

export function buildFoxSheet(scarf = SCARF_TEAL) {
  const pal = palette(scarf);
  const sheet = new Img(FRAME_W * 8, FRAME_H * 4);
  const right = new Img(FRAME_W * 8, FRAME_H);
  for (let i = 0; i < 8; i++) {
    const mode = i < 4 ? 'idle' : 'walk';
    const f = i % 4;
    composeFrame(sheet, i * FRAME_W, 0, 'down', mode, f, pal);
    composeFrame(sheet, i * FRAME_W, FRAME_H, 'up', mode, f, pal);
    composeFrame(right, i * FRAME_W, 0, 'right', mode, f, pal);
  }
  // Row 2 = left (mirrored per frame), row 3 = right.
  for (let i = 0; i < 8; i++) {
    sheet.blit(right, i * FRAME_W, FRAME_H * 2, { flipX: true, sx: i * FRAME_W, sy: 0, sw: FRAME_W, sh: FRAME_H });
    sheet.blit(right, i * FRAME_W, FRAME_H * 3, { sx: i * FRAME_W, sy: 0, sw: FRAME_W, sh: FRAME_H });
  }
  return sheet;
}
