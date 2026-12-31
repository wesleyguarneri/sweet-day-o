// "Sweet Day-O" pixel logo, drawn with a tiny bold bitmap font.

import { Img } from './canvas.mjs';
import { OUTLINE } from './palette.mjs';

const FONT = {
  S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  '-': ['...', '...', '...', '###', '...', '...', '...'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
};

// vertical gradient for the letter fill (top → bottom)
const FILL = ['#ffffff', '#fff8ea', '#ffedcc', '#ffdca4', '#ffc67e', '#ffac62', '#f8924e'];

export function buildLogo() {
  const SCALE = 2;
  const text = 'SWEET DAY-O';
  const glyphW = (ch) => FONT[ch][0].length * SCALE;
  const spacing = 2;
  const space = 6;
  const pad = 3;
  let width = pad;
  for (const ch of text) width += ch === ' ' ? space : glyphW(ch) + spacing;
  width += pad;
  const height = 7 * SCALE + pad * 2 + 4;
  const letters = new Img(width, height);

  let x = pad;
  const y0 = pad + 2;
  for (const ch of text) {
    if (ch === ' ') {
      x += space;
      continue;
    }
    FONT[ch].forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        if (row[rx] !== '#') continue;
        letters.fillRect(x + rx * SCALE, y0 + ry * SCALE, SCALE, SCALE, FILL[ry]);
      }
    });
    x += glyphW(ch) + spacing;
  }
  // drop shadow + outline
  const out = new Img(width, height);
  const shadow = new Img(width, height);
  shadow.blit(letters, 0, 0);
  for (let i = 0; i < shadow.data.length; i += 4) {
    if (shadow.data[i + 3]) shadow.data.set([0xb8, 0x3a, 0x4a, 255], i);
  }
  out.blit(shadow, 0, 2);
  out.blit(shadow, 1, 2);
  out.blit(letters, 0, 0);
  out.outline(OUTLINE);
  return out;
}
