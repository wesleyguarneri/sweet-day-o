// Faces of a fox with a heavy load, drawn over the fox sheet so one sheet fits
// every scarf colour. Same frames as the fox's; the three states (panting, red
// cheeks, worn out) are stacked below each other. Mirrored in src/characters/characterDefs.ts.

import { Img } from './canvas.mjs';
import { DOWN_BODY, FRAME_H, FRAME_W, PAD_X, PAD_Y, SIDE_BODY, headOffset } from './fox.mjs';

export const TIRED_LEVELS = 3;

/** Flushed versions of the fox's face colours (letters as in fox.mjs). */
const FLUSHED = { O: '#e4573a', h: '#f0805a', c: '#ffc4b0', C: '#e8a08c', p: '#e2453f' };
const CHEEK = '#ee6a62';
const MOUTH = '#7a1f2c';
const TONGUE = '#f2707c';

const FACES = {
  down: { body: DOWN_BODY, eyes: [[4, 5], [10, 11]], cheeks: [[3, 8], [4, 9], [3, 9], [12, 8], [11, 9], [12, 9]], mouth: [7, 8] },
  right: { body: SIDE_BODY, eyes: [[10, 11]], cheeks: [[8, 8], [9, 8], [8, 9], [9, 9]], mouth: [11, 12] },
};

function drawFace(img, ox, oy, { body, eyes, cheeks, mouth }, level, open, eyesShut) {
  if (level === 3) {
    for (let y = 5; y <= 9; y++) [...body[y]].forEach((ch, x) => FLUSHED[ch] && img.set(ox + x, oy + y, FLUSHED[ch]));
    // Drooping eyelids.
    if (!eyesShut) for (const cols of eyes) for (const x of cols) img.set(ox + x, oy + 6, FLUSHED.O);
  }
  if (level >= 2) for (const [x, y] of cheeks) img.set(ox + x, oy + y, level === 3 ? FLUSHED.p : CHEEK);
  for (const x of mouth) {
    img.set(ox + x, oy + 9, MOUTH);
    // Breathing hard: the mouth opens wide and the tongue hangs out.
    if (open) img.set(ox + x, oy + 10, TONGUE);
  }
}

export function buildTiredSheet() {
  const sheet = new Img(FRAME_W * 8, FRAME_H * 6 * TIRED_LEVELS);
  for (let level = 1; level <= TIRED_LEVELS; level++) {
    for (let row = 0; row < 6; row++) {
      if (row === 1) continue; // seen from behind: no face
      for (let i = 0; i < 8; i++) {
        const frame = new Img(FRAME_W, FRAME_H);
        const { dx, dy } = headOffset(row, i);
        const heaving = row >= 4 && i >= 4;
        drawFace(frame, PAD_X + dx, PAD_Y + dy, FACES[row === 0 ? 'down' : 'right'], level, i % 4 < 2, heaving);
        sheet.blit(frame, i * FRAME_W, ((level - 1) * 6 + row) * FRAME_H, { flipX: row === 2 || row === 4 });
      }
    }
  }
  return sheet;
}
