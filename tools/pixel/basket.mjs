// The basket every fox carries on its back, in five states from empty to
// nearly overflowing. Drawn apart from the fox, so one sheet fits every scarf
// colour. Frames match the fox sheet's (8 columns x 10 rows) and the five
// states are stacked below each other. Mirrored in src/characters/characterDefs.ts.

import { Img } from './canvas.mjs';
import { ROWS, effortPose, isEffortRow, isMirroredRow } from './fox.mjs';
import { FRUIT, HAY, OUTLINE, WOOD } from './palette.mjs';

export const BASKET_W = 36;
export const BASKET_H = 34;
export const BASKET_LEVELS = 5;
/** Where the fox's 16x20 drawing would sit inside a frame. */
const OX = 10;
const OY = 12;

/** Per state: how much wider and deeper the basket bulges, how far it sags, and the rows of fruit heaped on it. */
const LEVELS = [
  { wide: 0, deep: 0, sag: 0, rows: [] },
  { wide: 0, deep: 0, sag: 0, rows: [2] },
  { wide: 1, deep: 0, sag: 0, rows: [3, 2] },
  { wide: 2, deep: 1, sag: 1, rows: [4, 3, 2] },
  { wide: 4, deep: 2, sag: 2, rows: [5, 4, 3, 2] },
];
const KINDS = ['apple', 'orange', 'peach', 'pear', 'cherry'];

/** A tiny 4x4 fruit. */
function smallFruit(img, x, y, kind) {
  const [d, b, c] = FRUIT[kind];
  img.paint(['.bb.', 'bcbb', 'bbbd', '.dd.'], { d, b, c }, x, y);
}

/** Basket with its heap. `cx` = middle, `top` = rim, `sway` moves the top of the heap. From the `front` the fox hides the middle, so fruit spreads to the sides. */
function drawBasket(out, cx, top, w, h, rows, sway, level, front = false) {
  const img = new Img(BASKET_W, BASKET_H);
  const left = cx - Math.floor(w / 2);
  // Top rows of the heap first, so lower fruit overlaps them.
  for (let r = rows.length - 1; r >= 0; r--) {
    const n = rows[r];
    const step = Math.min(front ? 7 : 3, (w - 4) / Math.max(1, n - 1));
    const shift = r >= 2 ? sway : 0;
    for (let i = 0; i < n; i++) smallFruit(img, Math.round(cx - 2 - ((n - 1) * step) / 2 + i * step) + shift, top - 2 - r * 3, KINDS[(i * 2 + r * 3) % KINDS.length]);
  }
  for (let y = 0; y < h; y++) {
    // Narrower at the bottom; a heavy basket bulges in the middle instead.
    const inset = level >= 3 || front ? (y === h - 1 ? 1 : 0) : Math.floor((y * 2) / h);
    for (let x = inset; x < w - inset; x++) {
      const weave = (Math.floor(x / 2) + y) % 2;
      const shade = x > w * 0.7 || y === h - 1;
      img.set(left + x, top + y, y === 0 ? HAY[3] : weave ? (shade ? WOOD[2] : WOOD[3]) : shade ? WOOD[1] : WOOD[2]);
    }
  }
  if (!front) img.hline(left - 1, left + w, top, HAY[2]);
  img.hline(left, left + w - 2, top, HAY[3]);
  if (level === 0) img.hline(left + 1, left + w - 2, top - 1, WOOD[0]); // dark and empty inside
  img.outline(OUTLINE);
  out.blit(img, 0, 0);
}

/** How the fox's body moves in this frame (see composeFrame and composeEffort in fox.mjs). */
function motion(row, i) {
  if (isEffortRow(row)) {
    const { lean, dip } = effortPose(i < 4 ? 'shake' : 'heave', i % 4);
    return { dx: lean, dy: Math.min(dip, 0), sway: [0, 1, 0, -1][i % 4] };
  }
  const walking = i >= 4;
  return { dx: 0, dy: walking && i % 2 ? -1 : 0, sway: walking ? [0, 1, 0, -1][i % 4] : 0 };
}

export function buildBasketSheet() {
  const sheet = new Img(BASKET_W * 8, BASKET_H * ROWS * BASKET_LEVELS);
  LEVELS.forEach(({ wide, deep, sag, rows }, level) => {
    for (let row = 0; row < ROWS; row++) {
      for (let i = 0; i < 8; i++) {
        const frame = new Img(BASKET_W, BASKET_H);
        const { dx, dy, sway } = motion(row, i);
        // A heavy load doesn't bounce along with every step.
        const y = OY + sag + (level >= 4 && i % 4 === 3 ? 0 : dy);
        if (row === 0) drawBasket(frame, OX + 8, y + 8, 18 + wide, 8 + deep, rows.map((n) => n + 1), sway, level, true);
        else if (row === 1) drawBasket(frame, OX + 8, y + 7, 9 + wide, 7 + deep, rows, sway, level);
        else if (row === 6 || row === 7) drawBasket(frame, OX + 5 - Math.floor(wide / 2), y + 8, 13 + wide, 8 + deep, rows, sway, level, true);
        else if (row >= 8) drawBasket(frame, OX + 5 - Math.floor(wide / 2), y + 7, 9 + wide, 7 + deep, rows, sway, level);
        else drawBasket(frame, OX + dx + 1 - Math.floor(wide / 2), y + 8, 7 + wide, 7 + deep, rows.map((n) => Math.max(1, n - 1)), sway, level);
        // Hard work: drops of sweat.
        if (level === 4 && !isEffortRow(row) && i >= 4) {
          const x = row === 0 || row === 1 ? [0, 17][i % 2] : 13;
          frame.fillRect(OX + x, OY + 1 + (i % 2) * 2, 1, 2, '#9adcff');
        }
        sheet.blit(frame, i * BASKET_W, (level * ROWS + row) * BASKET_H, { flipX: isMirroredRow(row) });
      }
    }
  });
  return sheet;
}
