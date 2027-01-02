// Tiny in-world UI sprites: player tags ("P1".."P4"), HUD digits and the
// key and word labels over the foxes. Also the sound button's icons.

import { Img } from './canvas.mjs';
import { guardIcon } from './guard.mjs';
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
  ':': ['...', '.#.', '...', '.#.', '...'],
  P: ['###', '#.#', '###', '#..', '#..'],
  A: ['.#.', '#.#', '###', '#.#', '#.#'],
  C: ['###', '#..', '#..', '#..', '###'],
  D: ['##.', '#.#', '#.#', '#.#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'],
  F: ['###', '#..', '##.', '#..', '#..'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'],
  I: ['###', '.#.', '.#.', '.#.', '###'],
  K: ['#.#', '#.#', '##.', '#.#', '#.#'],
  L: ['#..', '#..', '#..', '#..', '###'],
  N: ['##.', '#.#', '#.#', '#.#', '#.#'],
  O: ['###', '#.#', '#.#', '#.#', '###'],
  R: ['##.', '#.#', '##.', '#.#', '#.#'],
  S: ['###', '#..', '###', '..#', '###'],
  T: ['###', '.#.', '.#.', '.#.', '.#.'],
  U: ['#.#', '#.#', '#.#', '#.#', '###'],
  X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
  '!': ['.#.', '.#.', '.#.', '...', '.#.'],
  ' ': ['...', '...', '...', '...', '...'],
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

/** "!" over a guard that has spotted a fox (5x9). */
function alertMark() {
  const img = new Img(5, 9);
  img.fillRect(2, 1, 1, 4, '#ffe14a');
  img.fillRect(1, 1, 3, 3, '#ffe14a');
  img.fillRect(2, 4, 1, 1, '#ffe14a');
  img.fillRect(2, 6, 1, 2, '#ffe14a');
  img.outline(OUTLINE);
  return img;
}

/** A line of text on a solid box, 9px high: `text.length * 4 + 3` wide. */
function label(text, ink, paper, edge) {
  const img = new Img(text.length * 4 + 3, edge ? 10 : 9);
  img.fillRect(1, 1, img.w - 2, 7, paper);
  img.fillRect(0, 0, img.w, 1, OUTLINE);
  img.fillRect(0, 8, img.w, 1, edge ?? OUTLINE);
  img.vline(0, 0, 8, OUTLINE);
  img.vline(img.w - 1, 0, 8, OUTLINE);
  if (edge) img.hline(0, img.w - 1, 9, OUTLINE);
  [...text].forEach((ch, i) => glyph(img, ch, 2 + i * 4, 2, ink));
  return img;
}

/** Names of the action keys and the words shown over foxes. Used by src/ui/FoxHints.ts. */
const KEYS = { space: 'SPACE', enter: 'ENTER', o: 'O', 0: '0', a: 'A' };
const WORDS = { shake: 'SHAKE', pickup: 'PICK UP', drop: 'DROP', help: 'HELP!', help1: 'HELP! 1/3', help2: 'HELP! 2/3', needs2: 'NEEDS 2 FOXES', otherside: 'OTHER SIDE' };

/** A 16x16 loudspeaker, with sound waves or crossed out. */
export function soundIcon(on) {
  const img = new Img(16, 16);
  const c = '#fff3dc';
  img.fillRect(1, 6, 3, 4, c);
  for (let k = 0; k < 4; k++) img.fillRect(4 + k, 5 - k, 1, 6 + k * 2, c);
  if (on) {
    img.vline(10, 6, 9, c);
    img.vline(12, 4, 11, c);
    img.set(11, 3, c);
    img.set(11, 12, c);
    img.set(9, 5, c);
    img.set(9, 10, c);
  } else {
    for (let k = 0; k < 5; k++) for (const d of [0, 1]) {
      img.set(Math.min(14, 10 + k + d), 5 + k, '#ff6a5e');
      img.set(Math.min(14, 10 + k + d), 9 - k, '#ff6a5e');
    }
  }
  return img;
}

/** Arrows for something off screen: east, north and north-east (the rest are mirrored). */
function arrow(dir) {
  const rows = {
    e: ['.........', '...oo....', '...oyo...', '.oooyyo..', '.oyyyyyo.', '.oooyyo..', '...oyo...', '...oo....', '.........'],
    n: ['.........', '....o....', '...oyo...', '..oyyyo..', '.oyyyyyo.', '.ooyyyoo.', '...oyo...', '...oyo...', '...ooo...'],
    ne: ['.........', '..oooooo.', '..oyyyyo.', '..ooyyyo.', '..oyyyyo.', '.oyyyoyo.', '.oyyo.oo.', '..oo.....', '.........'],
  }[dir];
  const img = new Img(9, 9);
  img.paint(rows, { o: OUTLINE, y: '#ffe14a' });
  return img;
}

/** A puff of breath. */
function puff() {
  const img = new Img(6, 5);
  img.paint(['.www..', 'wwwww.', 'wwwwwg', '.wwwg.', '..gg..'], { w: '#ffffff', g: '#c9dbe6' });
  return img;
}

/** Three bars: the in-game menu button (16x16). */
export function menuIcon() {
  const img = new Img(16, 16);
  for (const y of [3, 7, 11]) img.fillRect(2, y, 12, 2, '#fff3dc');
  return img;
}

export function buildUiSprites() {
  const s = {};
  for (let n = 0; n <= 9; n++) s[`digit_${n}`] = digit(n);
  s.digit_slash = digit('/');
  s.digit_colon = digit(':');
  s.guard_icon = guardIcon();
  s.alert = alertMark();
  s.puff = puff();
  for (const d of ['e', 'n', 'ne']) s[`arrow_${d}`] = arrow(d);
  PLAYER_COLORS.forEach((_, i) => (s[`tag_${i + 1}`] = tag(i)));
  for (const [id, text] of Object.entries(KEYS)) s[`key_${id}`] = label(text, OUTLINE, '#fff3dc', '#c49a7a');
  for (const [id, text] of Object.entries(WORDS)) s[`word_${id}`] = label(text, ['shake', 'pickup', 'drop'].includes(id) ? '#ffffff' : '#ffe14a', OUTLINE);
  return s;
}
