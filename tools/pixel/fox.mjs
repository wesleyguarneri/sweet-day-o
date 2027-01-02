// "Pip" — the original fox-cub character for Sweet Day-O.
// The fox is 16x20, drawn inside 24x22 frames so its tail, scarf and ears have
// room to move. Spritesheet: 8 columns (idle 0-3, walk 0-3) x 4 rows
// (down, up, left, right), then two rows (left, right) of shaking a tree 0-3
// and struggling with one that won't budge 0-3, then idle and walk again for the
// diagonals (down-left, down-right, up-left, up-right). Mirrored in src/characters/characterDefs.ts.

import { Img } from './canvas.mjs';

export const FRAME_W = 24;
export const FRAME_H = 22;
/** Where the 16x20 drawing sits inside its frame. */
export const PAD_X = 4;
export const PAD_Y = 2;
/** Rows of the fox, basket and tired sheets. */
export const ROWS = 10;
/** Rows with a fox at a trunk, and rows that are the next one mirrored. */
export const isEffortRow = (row) => row === 4 || row === 5;
export const isMirroredRow = (row) => row >= 2 && row % 2 === 0;

export const SCARF_TEAL = { s: '#3cc0b4', S: '#238a86' };

/** Mix a #rrggbb colour halfway to white. */
function lighten(hex) {
  return '#' + [1, 3, 5].map((i) => Math.round((parseInt(hex.slice(i, i + 2), 16) + 255) / 2).toString(16).padStart(2, '0')).join('');
}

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
    t: lighten(scarf.s),
    d: '#9adcff',
  };
}

// --- base art -------------------------------------------------------------------
// Rows 0..16 are head + body; feet are drawn procedurally at rows 17-18.

export const DOWN_BODY = [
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
  '..............ooo.',
  '.............oOOOo',
  '.............oOOro',
  '.............occCo',
  '..............ooo.',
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

export const SIDE_BODY = [
  // facing right
  '.....oo...oo....',
  '....oOOo.oOOo...',
  '....oOpOoOOpOo..',
  '....oOpOOOOpOo..',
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

// Three-quarter views, facing right.
export const DOWN_RIGHT_BODY = [
  '...oo......oo...',
  '..oOOo....oOOo..',
  '..oOpOo..oOpOo..',
  '..oOppOooOOpOo..',
  '..oOOOOhhhOOOo..',
  '.oOOOOOOOOOOOo..',
  '.oOOOOwkOOOwkOo.',
  '.oOOOOkkOOOkkOo.',
  '.oOOOcccOOkkcco.',
  '..oOOcpccccccpo.',
  '...oCcccccccoo..',
  '..osssssssssso..',
  '..oOOSsOcccOOo..',
  '.orOOSSOccccOo..',
  '.orOOOOOccccOo..',
  '.obrOOOOcccOro..',
  '..ooOOOOOOOoo...',
];
const DOWN_RIGHT_EYES = { rows: [6, 7], cols: [6, 7, 11, 12] };

const UP_RIGHT_BODY = [
  '....oo.....oo...',
  '...oOOo...oOOo..',
  '...oOrOo.oOrOo..',
  '...oOrrOoOrrOo..',
  '..oOOOOhhhOOOo..',
  '..oOOOOOhhOOOo..',
  '.oOOOOOOOOOOOo..',
  '.oOOOOOOOOOOkOo.',
  '.oOOOOOOOOOOcco.',
  '..oOOOOOOOOcccko',
  '..orrOOOOOOrcoo.',
  '..osssssssssso..',
  '..oOOOOOSsOOOo..',
  '.orOOOOOSSOOro..',
  '.orOOOOOOOOOro..',
  '.obrOOOOOOOrbo..',
  '..ooOOOOOOOoo...',
];

/** What each view is drawn from: body, eyes to blink with and feet. */
const VIEWS = {
  down: { body: DOWN_BODY, eyes: DOWN_EYES, feet: [3, 9] },
  up: { body: UP_BODY, eyes: null, feet: [3, 9] },
  right: { body: SIDE_BODY, eyes: SIDE_EYES, feet: [4, 9] },
  'down-right': { body: DOWN_RIGHT_BODY, eyes: DOWN_RIGHT_EYES, feet: [3, 8] },
  'up-right': { body: UP_RIGHT_BODY, eyes: null, feet: [3, 8] },
};
for (const [name, { body }] of Object.entries(VIEWS)) {
  if (body.length !== 17 || body.some((r) => r.length !== 16)) throw new Error(`fox ${name} art has the wrong size`);
}

// Scarf: a thick wrap round the neck (from row 10) with a loose end that moves.
const SCARF_Y = 10;
const WRAP_FRONT = ['..ottsssssssSo..', '.osttssssssssSo.', '.oSSSSSSSSSSSSo.'];
const WRAP_DIAGONAL = ['..ottssssssSo...', '.osttsssssssSo..', '.oSSSSSSSSSSSo..'];
const WRAP_SIDE = ['....ottssssSo...', '....osttsssSo...', '....oSSSSSSSo...'];
const END_FRONT = ['osssSo', 'otssSo', 'osssSo', 'oSoSSo', '.o.oo.'];
const END_SIDE_HANGING = ['.ooo', 'osss', 'otsS', 'osSo', 'oSo.', '.o..'];
const END_SIDE_FLYING = ['.ooo...', 'otttsoo', 'ossssss', '.oSSSSS', '..ooooo'];

function drawScarf(img, ox, oy, dir, mode, f, pal) {
  const y = oy + SCARF_Y;
  if (dir === 'right') {
    // Streams out behind while walking, hangs down at rest.
    if (mode === 'walk') img.paint(END_SIDE_FLYING, pal, ox - 2, y + (f % 2 ? -1 : 0));
    else img.paint(END_SIDE_HANGING, pal, ox + 2, y + 1);
    img.paint(WRAP_SIDE, pal, ox, y);
    return;
  }
  if (dir.endsWith('-right')) {
    const up = dir === 'up-right';
    if (mode === 'walk') img.paint(END_SIDE_FLYING, pal, ox - 3, y + (f % 2 ? -1 : 0) + (up ? 1 : 0));
    else img.paint(END_FRONT, pal, ox + (up ? 6 : 3), y + 2);
    img.paint(WRAP_DIAGONAL, pal, ox, y);
    return;
  }
  const sway = mode === 'walk' ? [1, 0, -1, 0][f] : 0;
  img.paint(END_FRONT, pal, ox + (dir === 'down' ? 3 : 8) + sway, y + 2);
  img.paint(WRAP_FRONT, pal, ox, y);
}

/** Shoulder straps of the basket (the basket itself is drawn in basket.mjs). */
function drawStraps(img, ox, oy, dir, pal) {
  if (dir.startsWith('up')) return; // hidden behind the basket
  for (const x of { down: [3, 12], right: [6], 'down-right': [4, 11] }[dir]) img.vline(ox + x, oy + 12, oy + 15, pal.b);
}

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

/**
 * Compose one frame.
 * @param dir 'down' | 'up' | 'right' | 'down-right' | 'up-right'
 * @param mode 'idle' | 'walk'
 * @param f frame index 0..3
 */
function composeFrame(img, ox, oy, dir, mode, f, pal) {
  drawShadow(img, ox, oy);
  let bodyDy = 0;
  let tailDx = 0;
  let feet;
  const view = VIEWS[dir];
  const [a, b] = view.feet;
  const diagonal = dir.endsWith('-right');
  const tailBehind = dir === 'right' || diagonal;

  if (mode === 'idle') {
    feet = [
      [a, 'ground'],
      [b, 'ground'],
    ];
    tailDx = f === 1 || f === 2 ? (tailBehind ? -1 : 1) : 0;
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
    } else if (diagonal) {
      // A short stride, and the trailing foot leaves the ground.
      feet = f === 0 ? [[a - 1, 'lift'], [b + 1, 'ground']] : [[a + 1, 'ground'], [b - 1, 'lift']];
    } else {
      feet = f === 0 ? [[a, 'ground'], [b, 'lift']] : [[a, 'lift'], [b, 'ground']];
    }
    tailDx = f === 0 ? 1 : f === 2 ? -1 : 0;
    if (tailBehind) tailDx = f === 0 ? -1 : f === 2 ? 1 : 0;
  }

  // Feet first (body overlaps their top).
  for (const [x, kind] of feet) drawFoot(img, ox + x, oy + 17, kind, pal);

  const body = mode === 'idle' && f === 3 && view.eyes ? blink(view.body, view.eyes) : view.body;
  // Idle "breath": the head dips by a pixel on frame 1.
  const headDip = mode === 'idle' && f === 1 ? 1 : 0;

  if (dir === 'down') img.paint(DOWN_TAIL, pal, ox + tailDx, oy + DOWN_TAIL_Y + bodyDy);
  if (dir === 'right') img.paint(SIDE_TAIL, pal, ox + tailDx, oy + SIDE_TAIL_Y + bodyDy);

  if (dir === 'down-right') img.paint(SIDE_TAIL, pal, ox - 2 + tailDx, oy + SIDE_TAIL_Y - 1 + bodyDy);

  // Body (rows 11+) then head (rows 0-10) so a dipping head overlaps the scarf.
  img.paint(body.slice(11), pal, ox, oy + 11 + bodyDy);
  img.paint(body.slice(0, 11), pal, ox, oy + bodyDy + headDip);

  drawStraps(img, ox, oy + bodyDy, dir, pal);
  if (dir === 'up') img.paint(UP_TAIL, pal, ox + tailDx, oy + UP_TAIL_Y + bodyDy);
  if (dir === 'up-right') img.paint(UP_TAIL, pal, ox - 3 + tailDx, oy + UP_TAIL_Y + bodyDy);
  drawScarf(img, ox, oy + bodyDy, dir, mode, f, pal);
}

// Front legs reaching out to a trunk on the right.
const ARMS = ['ooooo.', 'OOObbo', 'ooOObo', '..ooo.'];

/** Shake: rock back and forth. Heave: lean in, hold and tremble, slip back. */
export function effortPose(mode, f) {
  return mode === 'heave' ? { lean: [0, 1, 0, 1][f], dip: [1, 1, 1, 0][f] } : { lean: [-1, 0, 1, 0][f], dip: f % 2 ? -1 : 0 };
}

/** How far the head is from its usual place in a frame of the sheet (see composeFrame and composeEffort). */
export function headOffset(row, i) {
  const f = i % 4;
  if (isEffortRow(row)) {
    const { lean, dip } = effortPose(i < 4 ? 'shake' : 'heave', f);
    return { dx: lean, dy: dip };
  }
  return { dx: 0, dy: i < 4 ? (f === 1 ? 1 : 0) : f % 2 ? -1 : 0 };
}

/**
 * Pushing at a trunk, facing right.
 * @param mode 'shake' (quick rocking) | 'heave' (leaning in, slipping, eyes shut)
 */
function composeEffort(img, ox, oy, mode, f, pal) {
  drawShadow(img, ox, oy);
  const heave = mode === 'heave';
  const { lean, dip } = effortPose(mode, f);
  const [back, front] = VIEWS.right.feet;
  // Feet brace behind the body; while heaving the back one scrabbles.
  drawFoot(img, ox + back - 2 - (heave && f === 2 ? 1 : 0), oy + 17, heave && f === 3 ? 'lift' : 'ground', pal);
  drawFoot(img, ox + front - 1, oy + 17, dip < 0 ? 'long' : 'ground', pal);
  const x = ox + lean;
  img.paint(SIDE_TAIL, pal, x + (heave ? (f % 2 ? -1 : 0) : 0), oy + SIDE_TAIL_Y + dip + (heave && f === 1 ? -1 : 0));
  const body = heave ? blink(SIDE_BODY, SIDE_EYES) : SIDE_BODY;
  img.paint(body.slice(11), pal, x, oy + 11 + Math.min(dip, 0));
  img.paint(body.slice(0, 11), pal, x, oy + dip);
  drawScarf(img, x, oy + dip, 'right', 'idle', f, pal);
  drawStraps(img, x, oy + Math.min(dip, 0), 'right', pal);
  // Paws stay on the bark while the body rocks.
  img.paint(ARMS, pal, ox + 12, oy + 11 + (heave ? 1 : 0));
  // Sweat flies off.
  if (heave) for (const [dx, dy] of [[[2, 4]], [[1, 2], [3, 5]], [[0, 1], [1, 4]], [[0, 3]]][f]) img.fillRect(ox + dx, oy + dy, 1, 2, pal.d);
}

/** Just the face, seen from the front (16x16): the browser tab's icon. */
export function foxFace() {
  const img = new Img(16, 16);
  img.paint([...DOWN_BODY.slice(0, 11), '...oooooooooo...'], palette(), 0, 2);
  return img;
}

export function buildFoxSheet(scarf = SCARF_TEAL) {
  const pal = palette(scarf);
  const sheet = new Img(FRAME_W * 8, FRAME_H * ROWS);
  for (let i = 0; i < 8; i++) {
    const mode = i < 4 ? 'idle' : 'walk';
    const put = (dir, row, flipX = false) => {
      // Its own image, so nothing can spill into the next frame.
      const frame = new Img(FRAME_W, FRAME_H);
      composeFrame(frame, PAD_X, PAD_Y, dir, mode, i % 4, pal);
      sheet.blit(frame, i * FRAME_W, row * FRAME_H, { flipX });
    };
    put('down', 0);
    put('up', 1);
    put('right', 2, true); // left is right, mirrored
    put('right', 3);
    put('down-right', 6, true);
    put('down-right', 7);
    put('up-right', 8, true);
    put('up-right', 9);
    for (const row of [4, 5]) {
      const frame = new Img(FRAME_W, FRAME_H);
      composeEffort(frame, PAD_X, PAD_Y, i < 4 ? 'shake' : 'heave', i % 4, pal);
      sheet.blit(frame, i * FRAME_W, row * FRAME_H, { flipX: row === 4 });
    }
  }
  return sheet;
}
