// "Sweet Day O" pixel logo, drawn with a tiny bold bitmap font. The final
// "O" is a little orange.

import { Img } from './canvas.mjs';
import { OUTLINE, FRUIT, LEAF } from './palette.mjs';

const FONT = {
  S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
  W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
};

// vertical gradient for the letter fill (top → bottom)
const FILL = ['#ffffff', '#fff8ea', '#ffedcc', '#ffdca4', '#ffc67e', '#ffac62', '#f8924e'];

export function buildLogo() {
  const SCALE = 2;
  const text = 'SWEET DAY';
  const glyphW = 5 * SCALE;
  const spacing = 2;
  const space = 6;
  const pad = 3;
  let width = pad;
  for (const ch of text) width += ch === ' ' ? space : glyphW + spacing;
  width += space + 18 + pad;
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
    x += glyphW + spacing;
  }
  x += space - spacing;

  // The "O": a round orange with a leaf.
  const cx = x + 8;
  const cy = y0 + 7;
  letters.shadedEllipse(cx, cy, 7.5, 7.5, FRUIT.orange, { dither: true });
  letters.fillEllipse(cx, cy, 3, 3.2, null);
  for (let yy = 0; yy < height; yy++)
    for (let xx = 0; xx < width; xx++) {
      const nx = (xx + 0.5 - cx) / 3.2;
      const ny = (yy + 0.5 - cy) / 3.4;
      if (nx * nx + ny * ny <= 1) letters.clear(xx, yy);
    }
  letters.set(cx - 4, cy - 4, FRUIT.orange[3]);
  letters.set(cx - 5, cy - 3, FRUIT.orange[3]);
  letters.fillRect(cx, y0 - 2, 1, 2, '#6e4529');
  letters.paint(['.ll', 'lLl', 'll.'], { l: LEAF[3], L: LEAF[5] }, cx + 1, y0 - 3);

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
