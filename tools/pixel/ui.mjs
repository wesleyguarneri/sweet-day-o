// Tiny in-world UI sprites: player tags ("P1".."P5") and HUD digits.

import { Img } from './canvas.mjs';
import { OUTLINE, PLAYER_COLORS } from './palette.mjs';

// 3x5 pixel font.
const GLYPHS = {
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'],
  3: ['###', '..#', '.##', '..#', '###'],
  4: ['#.#', '#.#', '###', '..#', '..#'],
  5: ['###', '#..', '###', '..#', '###'],
  6: ['###', '#..', '###', '#.#', '###'],
  7: ['###', '..#', '.#.', '.#.', '.#.'],
  8: ['###', '#.#', '###', '#.#', '###'],
  9: ['###', '#.#', '###', '..#', '###'],
  '/': ['..#', '..#', '.#.', '#..', '#..'],
  P: ['###', '#.#', '###', '#..', '#..'],
};

function glyph(img, ch, x, y, color) {
  GLYPHS[ch].forEach((row, ry) => {
    for (let rx = 0; rx < 3; rx++) if (row[rx] === '#') img.set(x + rx, y + ry, color);
  });
}

/** White digit with a 1px outline: 5x7. */
function digit(n) {
  const img = new Img(5, 7);
  glyph(img, String(n), 1, 1, '#ffffff');
  img.outline(OUTLINE);
  return img;
}

/** Player tag: a coloured pill reading "P<n>" with a pointer underneath (13x11, tip at 6,10). */
function tag(index) {
  const { s, S } = PLAYER_COLORS[index];
  const img = new Img(13, 11);
  img.fillRect(2, 1, 9, 7, s);
  img.hline(1, 11, 2, s);
  img.hline(1, 11, 6, s);
  img.vline(1, 2, 6, s);
  img.vline(11, 2, 6, s);
  img.hline(2, 10, 7, S);
  img.set(1, 6, S);
  img.set(11, 6, S);
  img.hline(5, 7, 8, S);
  img.set(6, 9, S);
  glyph(img, 'P', 3, 2, '#ffffff');
  glyph(img, String(index + 1), 7, 2, '#ffffff');
  img.outline(OUTLINE);
  return img;
}

export function buildUiSprites() {
  const s = {};
  for (let n = 0; n <= 9; n++) s[`digit_${n}`] = digit(n);
  s.digit_slash = digit('/');
  PLAYER_COLORS.forEach((_, i) => (s[`tag_${i + 1}`] = tag(i)));
  return s;
}
