// Environment object sprites (trees, buildings, props, flora) and a simple
// shelf packer that produces a Phaser JSON-hash texture atlas.
//
// Every sprite is drawn on its own layer, outlined, then composited on top of
// a soft ground shadow. Sprite sizes/anchors are mirrored by the object
// catalogue in src/world/objectCatalog.ts.

import { Img, hash01, bayer } from './canvas.mjs';
import {
  OUTLINE, SHADOW, GRASS, WOOD, BARK, STONE, MOSS, LEAF, LEAF_CHERRY, PINE, BUSH, FRUIT,
  ROOF_RED, ROOF_BLUE, ROOF_GREEN, WALL, BARN_RED, GLASS, GOLD, HAY, FLOWERS, WATER,
} from './palette.mjs';

// --- helpers --------------------------------------------------------------------

function compose(w, h, { shadow, draw, outline = OUTLINE, outlineOpts }) {
  const out = new Img(w, h);
  if (shadow) shadow(out);
  const layer = new Img(w, h);
  draw(layer);
  if (outline) layer.outline(outline, outlineOpts);
  out.blit(layer, 0, 0);
  return out;
}

const ellipseShadow = (cx, cy, rx, ry) => (img) => img.fillEllipse(cx, cy, rx, ry, SHADOW);

/** A clustered, bumpy blob (tree canopy, bush, rock). */
function lumps(img, list, tones, opts = {}) {
  for (const [cx, cy, rx, ry, bias = 0] of list) {
    img.fillEllipse(cx, cy, rx, ry, tones[opts.ring ?? 0]);
    img.shadedEllipse(cx, cy - 0.5, rx - 1, ry - 1, tones.slice(opts.ring ?? 0), { bias });
  }
}

function pixels(img, list, color) {
  for (const [x, y] of list) img.set(x, y, color);
}

// --- fruit ----------------------------------------------------------------------

// 10x10 each, drawn large so every kind has its own silhouette: a lobed apple
// with a leaf, a round dimpled orange, a bell-shaped pear, a pair of cherries
// on joined stems, and a pointed peach with a cleft.
// d/b/c/h = dark → highlight, s = stem, l/L = leaf.
const FRUIT_ART = {
  apple: [
    '....s.lL..',
    '....slL...',
    '.bccsbbbb.',
    'bchhcbbbbb',
    'bchccbbbbd',
    'bcccbbbbbd',
    'bbbbbbbbdd',
    'bbbbbbbbdd',
    '.bbbbbbdd.',
    '..ddd.dd..',
  ],
  orange: [
    '....Ll....',
    '..bblsbb..',
    '.bccccbbb.',
    'bchhccbbbb',
    'bchccbbdbb',
    'bcccbbbbbd',
    'bbdbbbbbbd',
    'bbbbbdbbdd',
    '.bbbbbbdd.',
    '..dddddd..',
  ],
  pear: [
    '.....s....',
    '....slL...',
    '...bcbb...',
    '...bcbb...',
    '..bccbbb..',
    '.bchcbbbb.',
    '.bhhcbbbd.',
    '.bchcbbbd.',
    '.bbbbbbdd.',
    '..dddddd..',
  ],
  cherry: [
    '.....slLL.',
    '....ssll..',
    '...s..s...',
    '..s...s...',
    '.bbb...s..',
    'bhcbb.bbb.',
    'bccbdbhcbb',
    'bbbbdbccbb',
    '.bdd.bbbbd',
    '......ddd.',
  ],
  peach: [
    '..LL.s.ll.',
    '...Llslll.',
    '.bccdbbbb.',
    'bchhcdbbbb',
    'bhhcccdbbb',
    'bchcccdbbb',
    'bcccccdbbb',
    '.bccccdbb.',
    '..bccdbb..',
    '....bb....',
  ],
};

function fruitTones(kind) {
  const F = FRUIT[kind];
  return { d: F[0], b: F[1], c: F[2], h: F[3], s: WOOD[1], l: LEAF[3], L: LEAF[4] };
}

// --- trees ----------------------------------------------------------------------

function trunk(img, x0, y0, w, h) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      const t = (x - x0) / (w - 1);
      let c = t < 0.25 ? BARK[3] : t < 0.6 ? BARK[2] : BARK[1];
      if (hash01(x, y, 5) < 0.12) c = BARK[1];
      img.set(x, y, c);
    }
  }
  // root flare
  img.set(x0 - 1, y0 + h - 1, BARK[2]);
  img.set(x0 - 1, y0 + h - 2, BARK[2]);
  img.set(x0 + w, y0 + h - 1, BARK[1]);
  img.set(x0 + w, y0 + h - 2, BARK[1]);
}

function fruitTree(kind) {
  const tones = kind === 'cherry' ? LEAF_CHERRY : LEAF;
  return compose(48, 56, {
    shadow: ellipseShadow(24, 52, 16, 4),
    draw: (img) => {
      trunk(img, 20, 32, 8, 21);
      // low forks
      img.line(20, 38, 15, 32, BARK[2]);
      img.line(20, 39, 15, 33, BARK[1]);
      img.line(27, 37, 32, 31, BARK[2]);
      img.line(27, 38, 32, 32, BARK[1]);
      lumps(img, [
        [12, 28, 10.5, 8, -0.15],
        [36, 28, 10.5, 8, -0.15],
        [24, 31, 12, 7.5, -0.2],
        [24, 20, 20, 14],
        [14, 14, 10.5, 9, 0.05],
        [34, 14, 10.5, 9, 0.05],
        [24, 9.5, 11.5, 8, 0.1],
      ], tones);
    },
  });
}

/** A huge old fruit tree (80x88): takes two foxes to shake. */
function greatTree(kind) {
  const tones = kind === 'cherry' ? LEAF_CHERRY : LEAF;
  return compose(80, 88, {
    shadow: ellipseShadow(40, 83, 27, 5),
    draw: (img) => {
      trunk(img, 33, 48, 14, 36);
      // spreading roots
      for (const [x, y, w] of [[31, 82, 2], [30, 83, 3], [47, 82, 2], [47, 83, 3]]) img.fillRect(x, y, w, 1, x < 40 ? BARK[2] : BARK[1]);
      // a knot and grooves in the bark
      img.fillEllipse(41, 69, 2.5, 3, BARK[0]);
      img.fillEllipse(41, 69, 1.3, 1.8, BARK[1]);
      img.vline(36, 62, 78, BARK[1]);
      img.vline(44, 74, 81, BARK[0]);
      // heavy low forks
      for (let k = 0; k < 4; k++) {
        img.line(34, 58 + k, 23, 48 + k, k < 2 ? BARK[2] : BARK[1]);
        img.line(45, 57 + k, 57, 47 + k, k < 2 ? BARK[2] : BARK[0]);
      }
      lumps(img, [
        [17, 45, 15, 11, -0.15],
        [63, 45, 15, 11, -0.15],
        [40, 49, 19, 10.5, -0.2],
        [40, 32, 32, 21],
        [15, 30, 13.5, 13, 0],
        [65, 30, 13.5, 13, 0],
        [22, 18, 16, 13, 0.05],
        [58, 18, 16, 13, 0.05],
        [40, 13, 18, 11.5, 0.1],
      ], tones);
    },
  });
}

/** An ancient fruit tree (100x108): takes three foxes to shake. */
function tripleTree(kind) {
  const tones = kind === 'cherry' ? LEAF_CHERRY : LEAF;
  return compose(100, 108, {
    shadow: ellipseShadow(50, 103, 34, 5),
    draw: (img) => {
      trunk(img, 40, 60, 20, 44);
      for (const [x, y, w] of [[38, 101, 2], [36, 102, 4], [35, 103, 5], [60, 101, 2], [60, 102, 4], [60, 103, 5]]) img.fillRect(x, y, w, 1, x < 50 ? BARK[2] : BARK[1]);
      // a big knot and deep grooves
      img.fillEllipse(51, 85, 3.5, 4, BARK[0]);
      img.fillEllipse(51, 85, 2, 2.6, BARK[1]);
      img.vline(44, 74, 97, BARK[1]);
      img.vline(47, 91, 101, BARK[0]);
      img.vline(56, 76, 99, BARK[0]);
      for (let k = 0; k < 5; k++) {
        img.line(41, 71 + k, 26, 58 + k, k < 2 ? BARK[2] : BARK[1]);
        img.line(58, 70 + k, 74, 57 + k, k < 2 ? BARK[2] : BARK[0]);
      }
      lumps(img, [
        [20, 57, 18, 12, -0.15],
        [80, 57, 18, 12, -0.15],
        [50, 62, 24, 11, -0.2],
        [50, 40, 40, 26],
        [18, 38, 16.5, 16, 0],
        [82, 38, 16.5, 16, 0],
        [27, 22, 19, 15.5, 0.05],
        [73, 22, 19, 15.5, 0.05],
        [50, 16, 23, 14, 0.1],
      ], tones);
    },
  });
}

/**
 * A single fruit (12x12 with its outline). Fruit hangs as separate sprites so
 * it can be shaken off; where is listed in src/fruit/fruitCatalog.ts.
 */
function fruitSprite(kind) {
  return compose(12, 12, {
    draw: (img) => img.paint(FRUIT_ART[kind], fruitTones(kind), 1, 1),
  });
}

/** Small apple (8x8) used as the fruit symbol in the HUD. */
function fruitIcon() {
  return compose(8, 8, {
    draw: (img) => img.paint(['.sl.', 'bchb', 'bccd', '.dd.'], fruitTones('apple'), 2, 2),
  });
}

function fruitShadow() {
  return compose(12, 4, {
    draw: (img) => img.fillEllipse(6, 2, 5.5, 1.8, SHADOW),
    outline: null,
  });
}

function oakTree() {
  return compose(48, 56, {
    shadow: ellipseShadow(24, 52, 16, 4),
    draw: (img) => {
      trunk(img, 20, 32, 8, 21);
      // a branch peeking out
      img.line(27, 36, 31, 31, BARK[1]);
      img.line(27, 37, 31, 32, BARK[2]);
      lumps(img, [
        [12, 30, 10, 7, -0.2],
        [36, 30, 10, 7, -0.2],
        [24, 33, 11, 6, -0.25],
        [24, 20, 19, 14],
        [14, 14, 10, 8, 0.05],
        [34, 14, 10, 8, 0.05],
        [24, 9, 11, 7.5, 0.1],
      ], LEAF);
      // leaf highlights clusters
      for (let i = 0; i < 18; i++) {
        const x = 8 + Math.floor(hash01(i, 77) * 32);
        const y = 6 + Math.floor(hash01(77, i) * 20);
        if (img.alpha(x, y) && img.get(x, y)[1] > 150) img.set(x, y, LEAF[5]);
      }
    },
  });
}

function pineTree(variant = 0) {
  return compose(32, 48, {
    shadow: ellipseShadow(16, 45, 10, 3),
    draw: (img) => {
      trunk(img, 14, 38, 4, 8);
      const tiers = [
        [26, 41, 15],
        [17, 33, 12.5],
        [9, 24, 9.5],
        [1, 15, 6],
      ];
      tiers.forEach(([top, bottom, hw], ti) => {
        for (let y = top; y <= bottom; y++) {
          const k = (y - top) / (bottom - top);
          const half = 1 + k * hw;
          for (let x = Math.floor(16 - half); x <= Math.ceil(15 + half); x++) {
            if (y === bottom && (x + ti + variant) % 3 === 0) continue; // jagged hem
            const t = (x + 0.5 - 16) / half;
            let light = 0.75 - t * 0.45 - k * 0.35;
            if (bottom - y < 2) light -= 0.35;
            light = Math.max(0, Math.min(0.999, light));
            const f = light * (PINE.length - 1);
            let idx = Math.floor(f);
            if (f - idx > bayer(x, y)) idx++;
            img.set(x, y, PINE[Math.min(PINE.length - 1, idx)]);
          }
        }
      });
    },
  });
}

// --- bushes, rocks, wood ------------------------------------------------------------

function bush(berries = false) {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 7, 2),
    draw: (img) => {
      lumps(img, [
        [4.5, 11, 4, 3.5, -0.1],
        [11.5, 11, 4, 3.5, -0.1],
        [8, 9.5, 6.5, 5],
        [8, 6.5, 4.5, 3.5, 0.1],
      ], BUSH);
      if (berries) {
        for (const [x, y] of [[4, 9], [9, 6], [11, 10], [6, 12], [12, 7]]) {
          img.set(x, y, FRUIT.berry[1]);
          img.set(x + 1, y, FRUIT.berry[2]);
          img.set(x, y + 1, FRUIT.berry[0]);
          img.set(x + 1, y + 1, FRUIT.berry[1]);
        }
      }
    },
  });
}

function bushLarge() {
  return compose(32, 20, {
    shadow: ellipseShadow(16, 18, 14, 2.5),
    draw: (img) => {
      lumps(img, [
        [6, 13, 5.5, 4.5, -0.1],
        [26, 13, 5.5, 4.5, -0.1],
        [16, 13, 8, 5, -0.1],
        [10, 9, 7, 5.5],
        [22, 9, 7, 5.5],
        [16, 6, 6, 4.5, 0.1],
      ], BUSH);
      for (const [x, y] of [[7, 8], [20, 6], [25, 11], [13, 12]]) {
        img.set(x, y, FLOWERS.white[1]);
        img.set(x + 1, y, FLOWERS.yellow[1]);
      }
    },
  });
}

function rockSmall() {
  return compose(16, 12, {
    shadow: ellipseShadow(8, 10.5, 7, 1.8),
    draw: (img) => {
      img.shadedEllipse(8, 7, 6.5, 4.5, STONE);
      for (let x = 0; x < 16; x++) for (let y = 10; y < 12; y++) img.clear(x, y);
      pixels(img, [[6, 6], [7, 7], [7, 8]], STONE[1]);
      pixels(img, [[6, 3], [7, 3]], MOSS[1]);
      img.set(8, 3, MOSS[0]);
    },
  });
}

function rockLarge(mossy = false) {
  return compose(32, 24, {
    shadow: ellipseShadow(16, 21, 14, 2.5),
    draw: (img) => {
      lumps(img, [
        [11, 15, 9.5, 7, -0.05],
        [22, 15.5, 8.5, 6.5, -0.1],
        [15, 10, 8, 6, 0.1],
      ], STONE);
      for (let x = 0; x < 32; x++) for (let y = 21; y < 24; y++) img.clear(x, y);
      img.line(13, 12, 15, 16, STONE[1]);
      img.line(15, 16, 14, 19, STONE[1]);
      img.line(24, 14, 22, 17, STONE[1]);
      if (mossy) {
        for (let x = 8; x < 24; x++) {
          const top = [...Array(24).keys()].find((y) => img.alpha(x, y));
          if (top === undefined) continue;
          const depth = 1 + Math.floor(hash01(x, 9) * 3);
          for (let k = 0; k < depth; k++) img.set(x, top + k, k === 0 ? MOSS[1] : MOSS[0]);
        }
      }
    },
  });
}

function pebbles() {
  return compose(16, 16, {
    draw: (img) => {
      for (const [x, y, w] of [[3, 10, 3], [9, 12, 2], [11, 7, 3], [5, 5, 2]]) {
        img.fillRect(x, y, w, 2, STONE[2]);
        img.set(x, y, STONE[3]);
        img.hline(x, x + w - 1, y + 2, STONE[0]);
      }
    },
    outline: null,
  });
}

function stump() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 13.5, 7, 2),
    draw: (img) => {
      img.fillRect(3, 7, 10, 6, BARK[2]);
      for (let y = 7; y < 13; y++) {
        img.set(3, y, BARK[3]);
        img.set(11, y, BARK[1]);
        img.set(12, y, BARK[1]);
      }
      img.set(2, 12, BARK[2]);
      img.set(13, 12, BARK[1]);
      img.fillEllipse(8, 7, 5, 2.6, WOOD[4]);
      img.fillEllipse(8, 7, 3, 1.4, WOOD[3]);
      img.set(8, 7, WOOD[2]);
    },
  });
}

function log() {
  return compose(32, 16, {
    shadow: ellipseShadow(16, 13.5, 14, 2),
    draw: (img) => {
      for (let y = 5; y <= 12; y++) {
        const t = (y - 5) / 7;
        const c = t < 0.25 ? BARK[3] : t < 0.7 ? BARK[2] : BARK[1];
        img.hline(4, 27, y, c);
      }
      for (let x = 6; x < 26; x += 5) img.set(x + (x % 3), 8, BARK[1]);
      img.fillEllipse(27, 8.5, 2.6, 4, WOOD[4]);
      img.fillEllipse(27, 8.5, 1.2, 2, WOOD[3]);
      img.set(14, 4, LEAF[3]);
      img.set(15, 4, LEAF[4]);
      img.set(15, 3, LEAF[3]);
    },
  });
}

// --- flora ------------------------------------------------------------------------

function flowerPatch(colorName) {
  const P = FLOWERS[colorName];
  return compose(16, 16, {
    draw: (img) => {
      const spots = [[4, 6], [11, 4], [8, 10], [13, 11], [3, 12]];
      for (const [x, y] of spots) {
        img.vline(x, y + 1, y + 3, GRASS.deep);
        img.set(x + 1, y + 3, GRASS.dark);
        img.set(x - 1, y + 2, GRASS.dark);
      }
      for (const [x, y] of spots) {
        img.set(x, y - 1, P[1]);
        img.set(x - 1, y, P[1]);
        img.set(x + 1, y, P[0]);
        img.set(x, y + 1, P[0]);
        img.set(x - 1, y - 1, P[2]);
        img.set(x, y, colorName === 'yellow' ? '#a8641c' : GOLD[2]);
      }
    },
    outline: null,
  });
}

function tulips() {
  return compose(16, 16, {
    draw: (img) => {
      const cols = [FLOWERS.red, FLOWERS.yellow, FLOWERS.pink, FLOWERS.red];
      [[3, 5], [7, 8], [11, 5], [13, 10]].forEach(([x, y], i) => {
        const P = cols[i];
        img.vline(x, y + 2, y + 6, GRASS.deep);
        img.set(x - 1, y + 5, GRASS.dark);
        img.set(x - 1, y + 4, GRASS.light);
        img.paint(['a.a', 'bab', 'bbc', '.c.'], { a: P[2], b: P[1], c: P[0] }, x - 1, y - 1);
      });
    },
    outline: null,
  });
}

function sunflower() {
  return compose(16, 24, {
    shadow: ellipseShadow(8, 22.5, 4, 1.2),
    draw: (img) => {
      img.vline(8, 9, 22, GRASS.deep);
      img.vline(9, 10, 22, GRASS.dark);
      img.paint(['ll.', '.ll'], { l: GRASS.base }, 4, 14);
      img.paint(['.ll', 'll.'], { l: GRASS.base }, 10, 17);
      img.fillEllipse(8.5, 6, 6, 5.5, FLOWERS.yellow[1]);
      for (const [x, y] of [[3, 4], [5, 1], [8, 0], [11, 1], [13, 4], [13, 8], [3, 8], [8, 11]])
        img.set(x, y, FLOWERS.yellow[2]);
      img.fillEllipse(8.5, 6, 3, 2.8, '#7a4a1e');
      img.set(7, 5, '#a8702e');
      img.set(9, 7, '#4e2e14');
    },
    outlineOpts: {},
  });
}

function mushrooms() {
  return compose(16, 16, {
    draw: (img) => {
      const pal = { r: '#d83a3a', R: '#a02028', w: '#fff4e6', W: '#d8c6b0', h: '#ff7a6a' };
      img.paint(['.hrr.', 'hrwrr', 'rrrwR', '.WwW.', '.wwW.'], pal, 3, 7);
      img.paint(['.hr.', 'rwrR', '.wW.'], pal, 9, 10);
    },
  });
}

function grassTuft() {
  return compose(16, 16, {
    draw: (img) => {
      const blades = [[4, 14, 2, 7], [6, 14, 5, 5], [8, 14, 8, 4], [10, 14, 11, 6], [12, 14, 14, 8], [7, 14, 7, 6]];
      blades.forEach(([x0, y0, x1, y1], i) => img.line(x0, y0, x1, y1, i % 2 ? GRASS.light : GRASS.dark));
      img.set(8, 4, GRASS.highlight);
      img.set(5, 5, GRASS.highlight);
    },
    outline: null,
  });
}

function reeds() {
  return compose(16, 24, {
    draw: (img) => {
      img.line(2, 23, 1, 13, GRASS.base);
      img.line(14, 23, 15, 14, GRASS.base);
      img.line(9, 23, 8, 14, GRASS.light);
      const stalks = [[4, 6], [7, 3], [10, 5], [12, 9]];
      stalks.forEach(([x, top], i) => {
        img.vline(x, top + 4, 23, i % 2 ? GRASS.dark : GRASS.base);
        img.fillRect(x - 1 + (i % 2), top, 2, 4, '#9a6234');
        img.set(x - 1 + (i % 2), top, '#c88a52');
        img.set(x - 1 + (i % 2), top + 1, '#b47a46');
        img.set(x, top - 1, GRASS.light);
      });
    },
    outline: '#2c6e38',
  });
}

function lilyPad(flower) {
  return compose(16, 16, {
    draw: (img) => {
      img.fillEllipse(8, 9, 5.5, 3.6, '#3f8c3c');
      img.fillEllipse(7.5, 8.5, 4.5, 2.6, '#5aa845');
      img.line(8, 9, 12, 7, '#2c6e38');
      img.set(12, 8, null);
      if (flower) {
        img.paint(['.p.', 'pwp', '.p.'], { p: FLOWERS.pink[1], w: FLOWERS.pink[2] }, 5, 6);
      }
    },
    outline: '#2c5d7c',
  });
}

function butterfly(color, frame) {
  const P = FLOWERS[color];
  return compose(8, 8, {
    draw: (img) => {
      if (frame === 0) img.paint(['ab..ba', 'abkkba', '.bkkb.', '.a..a.'], { a: P[2], b: P[1], k: OUTLINE }, 1, 2);
      else img.paint(['..kk..', '.bkkb.', '.akka.', '......'], { a: P[2], b: P[1], k: OUTLINE }, 1, 2);
    },
    outline: null,
  });
}

// --- hedges -------------------------------------------------------------------

/** A clipped hedge block (16x24): leafy top, darker front. mask as for fences. */
function hedge(mask) {
  const img = new Img(16, 24);
  const [n, e, s, w] = [mask & 1, mask & 2, mask & 4, mask & 8];
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 16; x++) {
      // Leaf clumps: an offset 4x4 pattern that tiles across blocks.
      const cx = (x + (((y >> 2) & 1) ? 2 : 0)) & 3;
      const cy = y & 3;
      const front = y >= 16;
      let tone = front ? 1 : 3;
      if (cy === 0 && cx < 2) tone++;
      if (cy === 3 || cx === 3) tone--;
      if (y === 16) tone = 0;
      img.set(x, y, LEAF[tone]);
    }
  }
  if (!n) { img.hline(0, 15, 1, LEAF[5]); img.hline(0, 15, 0, OUTLINE); }
  if (!w) { img.vline(0, 0, 23, OUTLINE); img.vline(1, 2, 14, LEAF[4]); }
  if (!e) { img.vline(15, 0, 23, OUTLINE); img.vline(14, 2, 14, LEAF[2]); }
  if (!s) img.hline(0, 15, 23, OUTLINE);
  for (const [open, x, y, ix] of [[!n && !w, 0, 0, 1], [!n && !e, 15, 0, 14], [!s && !w, 0, 23, 1], [!s && !e, 15, 23, 14]]) {
    if (!open) continue;
    img.clear(x, y);
    img.set(ix, y === 0 ? 1 : 22, OUTLINE);
  }
  return img;
}

// --- fences -------------------------------------------------------------------

/** mask bits: N=1, E=2, S=4, W=8 */
function fence(mask) {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14.5, 4, 1.2),
    draw: (img) => {
      const rail = (x0, x1, y) => {
        img.hline(x0, x1, y, WOOD[3]);
        img.hline(x0, x1, y + 1, WOOD[2]);
      };
      if (mask & 8) { rail(0, 7, 5); rail(0, 7, 10); }
      if (mask & 2) { rail(8, 15, 5); rail(8, 15, 10); }
      if (mask & 1) { img.vline(7, 0, 3, WOOD[3]); img.vline(8, 0, 3, WOOD[2]); }
      if (mask & 4) { img.vline(7, 12, 15, WOOD[3]); img.vline(8, 12, 15, WOOD[2]); }
      // post
      for (let y = 2; y <= 13; y++) {
        img.set(6, y, WOOD[3]);
        img.set(7, y, WOOD[2]);
        img.set(8, y, WOOD[2]);
        img.set(9, y, WOOD[1]);
      }
      img.hline(6, 9, 2, WOOD[4]);
      img.set(7, 7, WOOD[1]);
    },
  });
}

// --- buildings -------------------------------------------------------------------

function roofRows(img, x0, x1, y, tones, row) {
  // Shingle courses: 3px tall, ticks offset every other course.
  const base = row % 2 ? tones[2] : tones[3];
  for (let x = x0; x <= x1; x++) {
    img.set(x, y, base);
    img.set(x, y + 1, base);
    img.set(x, y + 2, tones[1]);
    if ((x + (row % 2) * 3) % 6 === 0) img.set(x, y + 1, tones[1]);
  }
}

function windowPane(img, x, y, w = 8, h = 7) {
  img.fillRect(x, y, w, h, WOOD[3]);
  img.fillRect(x + 1, y + 1, w - 2, h - 2, GLASS[1]);
  img.fillRect(x + 1, y + 1, Math.floor((w - 2) / 2), 2, GLASS[2]);
  img.set(x + 1, y + 1, GLASS[3]);
  img.vline(x + Math.floor(w / 2), y + 1, y + h - 2, WOOD[2]);
  img.hline(x + 1, x + w - 2, y + Math.floor(h / 2), WOOD[2]);
}

function flowerBox(img, x, y, w) {
  img.fillRect(x, y + 1, w, 2, WOOD[1]);
  img.hline(x, x + w - 1, y + 1, WOOD[2]);
  for (let i = 0; i < w; i += 2) {
    img.set(x + i, y, i % 4 ? FLOWERS.red[1] : FLOWERS.yellow[1]);
    img.set(x + i + 1, y, GRASS.dark);
  }
}

function cottage(roof) {
  return compose(48, 48, {
    shadow: ellipseShadow(24, 45.5, 23, 3),
    draw: (img) => {
      // chimney (behind the roof)
      img.fillRect(32, 1, 5, 12, STONE[2]);
      img.vline(32, 1, 12, STONE[3]);
      img.vline(36, 1, 12, STONE[1]);
      img.hline(31, 37, 1, STONE[3]);
      // walls
      img.fillRect(5, 25, 38, 20, WALL[3]);
      for (let y = 29; y < 45; y += 4) img.hline(7, 40, y, WALL[2]);
      img.fillRect(5, 25, 2, 20, WOOD[2]);
      img.fillRect(41, 25, 2, 20, WOOD[1]);
      img.hline(5, 42, 44, WALL[1]);
      img.hline(7, 40, 28, WALL[1]);
      img.hline(7, 40, 29, WALL[2]);
      // roof: trapezoid with shingle courses
      const top = 6;
      const bottom = 27;
      let row = 0;
      for (let y = top; y <= bottom - 2; y += 3, row++) {
        const t = (y - top) / (bottom - top);
        const half = 11 + t * 12;
        roofRows(img, Math.round(24 - half), Math.round(23 + half), y, roof, row);
      }
      for (let y = bottom - 1; y <= bottom; y++) img.hline(2, 45, y, roof[0]);
      img.hline(13, 34, top, roof[4]);
      img.hline(14, 33, top + 1, roof[3]);
      // door
      img.fillRect(21, 33, 7, 12, WOOD[2]);
      img.hline(22, 26, 32, WOOD[2]);
      img.vline(21, 33, 44, WOOD[3]);
      img.vline(24, 33, 44, WOOD[1]);
      img.vline(27, 33, 44, WOOD[1]);
      img.set(26, 39, GOLD[2]);
      img.fillRect(20, 45, 9, 2, STONE[2]);
      img.hline(20, 28, 45, STONE[3]);
      // windows + flower boxes
      windowPane(img, 9, 31);
      windowPane(img, 31, 31);
      flowerBox(img, 8, 38, 10);
      flowerBox(img, 30, 38, 10);
    },
  });
}

function barn() {
  return compose(64, 64, {
    shadow: ellipseShadow(32, 61, 31, 3),
    draw: (img) => {
      // walls with vertical planks
      for (let x = 5; x <= 58; x++) {
        const c = x % 4 === 0 ? BARN_RED[1] : x < 10 ? BARN_RED[3] : BARN_RED[2];
        img.vline(x, 28, 60, c);
      }
      img.hline(5, 58, 28, BARN_RED[0]);
      img.hline(5, 58, 29, BARN_RED[1]);
      // white trim
      img.vline(5, 28, 60, WALL[4]);
      img.vline(58, 28, 60, WALL[2]);
      img.hline(5, 58, 60, WALL[2]);
      // big door with X braces
      img.fillRect(21, 39, 22, 21, BARN_RED[1]);
      img.vline(21, 39, 59, WALL[4]);
      img.vline(42, 39, 59, WALL[2]);
      img.vline(31, 39, 59, WALL[3]);
      img.vline(32, 39, 59, WALL[2]);
      img.hline(21, 42, 39, WALL[4]);
      img.line(22, 40, 30, 58, WALL[3]);
      img.line(30, 40, 22, 58, WALL[3]);
      img.line(33, 40, 41, 58, WALL[3]);
      img.line(41, 40, 33, 58, WALL[3]);
      // gambrel roof
      const top = 3;
      let row = 0;
      for (let y = top; y <= 26; y += 3, row++) {
        const t = (y - top) / (26 - top);
        const half = t < 0.45 ? 14 + (t / 0.45) * 12 : 26 + ((t - 0.45) / 0.55) * 4;
        roofRows(img, Math.round(32 - half), Math.round(31 + half), y, STONE, row);
      }
      img.hline(1, 62, 27, STONE[0]);
      img.hline(1, 62, 28, STONE[0]);
      img.hline(19, 44, top, STONE[4]);
      // hay loft window
      img.fillRect(27, 30, 10, 7, WALL[4]);
      img.fillRect(28, 31, 8, 5, '#3a2418');
      img.fillRect(28, 34, 8, 2, HAY[2]);
      img.set(30, 33, HAY[3]);
      img.set(33, 33, HAY[1]);
      // small side windows
      windowPane(img, 9, 40, 7, 7);
      windowPane(img, 48, 40, 7, 7);
    },
  });
}

function shed() {
  return compose(32, 32, {
    shadow: ellipseShadow(16, 30, 15, 2.5),
    draw: (img) => {
      for (let x = 4; x <= 27; x++) img.vline(x, 15, 29, x % 3 === 0 ? WOOD[1] : x < 8 ? WOOD[3] : WOOD[2]);
      img.hline(4, 27, 29, WOOD[0]);
      let row = 0;
      for (let y = 3; y <= 13; y += 3, row++) {
        const half = 9 + ((y - 3) / 10) * 6;
        roofRows(img, Math.round(16 - half), Math.round(15 + half), y, ROOF_GREEN, row);
      }
      img.hline(1, 30, 15, ROOF_GREEN[0]);
      img.hline(7, 24, 3, ROOF_GREEN[3]);
      img.fillRect(12, 19, 8, 10, WOOD[1]);
      img.vline(12, 19, 28, WOOD[2]);
      img.line(13, 20, 18, 27, WOOD[2]);
      img.set(18, 24, GOLD[2]);
    },
  });
}

function windmillBase() {
  return compose(40, 64, {
    shadow: ellipseShadow(20, 61, 17, 3),
    draw: (img) => {
      for (let y = 16; y <= 60; y++) {
        const t = (y - 16) / 44;
        const half = 9 + t * 6;
        for (let x = Math.round(20 - half); x <= Math.round(19 + half); x++) {
          const u = (x - (20 - half)) / (2 * half);
          let c = u < 0.2 ? WALL[4] : u < 0.65 ? WALL[3] : u < 0.85 ? WALL[2] : WALL[1];
          if (y % 7 === 0) c = WALL[1];
          img.set(x, y, c);
        }
      }
      // conical cap
      for (let y = 3; y <= 18; y++) {
        const half = 2 + ((y - 3) / 15) * 10;
        for (let x = Math.round(20 - half); x <= Math.round(19 + half); x++) {
          const u = (x - (20 - half)) / (2 * half);
          img.set(x, y, u < 0.3 ? ROOF_RED[3] : u < 0.7 ? ROOF_RED[2] : ROOF_RED[1]);
        }
      }
      img.hline(8, 31, 18, ROOF_RED[0]);
      img.fillRect(16, 48, 8, 12, WOOD[2]);
      img.hline(17, 22, 47, WOOD[2]);
      img.vline(20, 48, 59, WOOD[1]);
      windowPane(img, 16, 30, 7, 7);
    },
  });
}

/** Sails rasterised at an angle so rotation frames stay pixel-crisp. */
function windmillBlades(angleDeg) {
  return compose(48, 48, {
    draw: (img) => {
      const a = (angleDeg * Math.PI) / 180;
      for (let y = 0; y < 48; y++) {
        for (let x = 0; x < 48; x++) {
          const px = x + 0.5 - 24;
          const py = y + 0.5 - 24;
          for (let k = 0; k < 4; k++) {
            const t = a + (k * Math.PI) / 2;
            const along = px * Math.cos(t) + py * Math.sin(t);
            const perp = -px * Math.sin(t) + py * Math.cos(t);
            if (along > 2 && along < 22.5 && Math.abs(perp) <= 0.9) img.set(x, y, WOOD[1]);
            else if (along > 6 && along < 22.5 && perp > 0.9 && perp < 6) {
              const lattice = Math.abs(((along % 4) + 4) % 4) < 1 || perp > 5;
              img.set(x, y, lattice ? WOOD[2] : perp < 3 ? WALL[4] : WALL[3]);
            }
          }
        }
      }
      img.fillEllipse(24, 24, 2.6, 2.6, WOOD[3]);
      img.set(23, 23, WOOD[4]);
    },
  });
}

function well() {
  return compose(32, 32, {
    shadow: ellipseShadow(16, 29.5, 13, 2.5),
    draw: (img) => {
      // posts and roof
      img.fillRect(5, 6, 2, 16, WOOD[2]);
      img.fillRect(25, 6, 2, 16, WOOD[1]);
      img.hline(6, 26, 9, WOOD[1]);
      for (let y = 0; y <= 7; y++) {
        const half = 4 + y * 1.7;
        img.hline(Math.round(16 - half), Math.round(15 + half), y, y % 3 === 2 ? ROOF_RED[1] : y < 3 ? ROOF_RED[3] : ROOF_RED[2]);
      }
      // rope and bucket
      img.vline(16, 10, 15, '#c8b08a');
      img.fillRect(14, 15, 5, 4, WOOD[2]);
      img.hline(14, 18, 15, WOOD[3]);
      // stone ring
      for (let y = 17; y <= 29; y++) {
        for (let x = 4; x <= 27; x++) {
          const brick = ((x + (Math.floor(y / 3) % 2) * 3) % 6 === 0) || y % 3 === 0;
          img.set(x, y, brick ? STONE[1] : x < 10 ? STONE[3] : STONE[2]);
        }
      }
      img.fillEllipse(16, 18, 12, 3.5, STONE[3]);
      img.fillEllipse(16, 18, 9.5, 2.2, '#1e3550');
      img.hline(13, 18, 18, WATER.deep);
    },
  });
}

function marketStall() {
  return compose(32, 32, {
    shadow: ellipseShadow(16, 30, 15, 2.5),
    draw: (img) => {
      img.fillRect(3, 8, 2, 22, WOOD[2]);
      img.fillRect(27, 8, 2, 22, WOOD[1]);
      img.fillRect(2, 19, 28, 10, WOOD[2]);
      for (let x = 2; x < 30; x += 4) img.vline(x, 20, 28, WOOD[1]);
      img.hline(2, 29, 19, WOOD[3]);
      // fruit crates on the counter
      const crates = [[4, 'apple'], [11, 'orange'], [18, 'pear'], [24, 'peach']];
      for (const [x, kind] of crates) {
        img.fillRect(x, 16, 5, 3, WOOD[3]);
        const F = FRUIT[kind];
        img.hline(x, x + 4, 15, F[1]);
        img.set(x + 1, 14, F[2]);
        img.set(x + 3, 14, F[1]);
        img.set(x + 1, 15, F[3]);
      }
      // striped awning
      for (let y = 1; y <= 9; y++) {
        for (let x = 0; x <= 31; x++) {
          const stripe = Math.floor(x / 4) % 2;
          img.set(x, y, stripe ? WALL[4] : ROOF_RED[2]);
        }
      }
      for (let x = 0; x <= 31; x++) {
        const stripe = Math.floor(x / 4) % 2;
        if (x % 4 !== 3) img.set(x, 10, stripe ? WALL[2] : ROOF_RED[1]);
      }
      img.hline(0, 31, 1, ROOF_RED[3]);
    },
  });
}

function haybale() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 7, 2),
    draw: (img) => {
      img.fillRect(2, 4, 12, 10, HAY[2]);
      for (let x = 2; x < 14; x++) img.set(x, 4, HAY[3]);
      for (let y = 4; y < 14; y++) { img.set(2, y, HAY[3]); img.set(13, y, HAY[1]); }
      img.vline(5, 4, 13, '#8a5a1e');
      img.vline(10, 4, 13, '#8a5a1e');
      for (const [x, y] of [[3, 7], [7, 9], [12, 6], [8, 12], [11, 11]]) img.set(x, y, HAY[1]);
    },
  });
}

function crate() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 7, 2),
    draw: (img) => {
      img.fillRect(2, 3, 12, 11, WOOD[3]);
      img.fillRect(3, 4, 10, 9, WOOD[2]);
      img.line(3, 4, 12, 12, WOOD[3]);
      img.hline(2, 13, 3, WOOD[4]);
      img.hline(2, 13, 13, WOOD[1]);
    },
  });
}

function barrel() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 6, 2),
    draw: (img) => {
      for (let y = 2; y <= 13; y++) {
        const bulge = y > 4 && y < 11 ? 1 : 0;
        for (let x = 4 - bulge; x <= 11 + bulge; x++) {
          const u = (x - 3) / 10;
          img.set(x, y, u < 0.3 ? WOOD[3] : u < 0.75 ? WOOD[2] : WOOD[1]);
        }
      }
      img.hline(3, 12, 5, STONE[1]);
      img.hline(3, 12, 10, STONE[1]);
      img.fillEllipse(8, 2.5, 4, 1.4, WOOD[4]);
    },
  });
}

function beehive() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 6, 2),
    draw: (img) => {
      img.fillRect(3, 11, 10, 3, WOOD[2]);
      for (let y = 2; y <= 11; y++) {
        const half = Math.min(5.5, 2 + (y - 2) * 0.9);
        for (let x = Math.round(8 - half); x <= Math.round(7 + half); x++) {
          const u = (x - (8 - half)) / (2 * half);
          img.set(x, y, y % 3 === 1 ? HAY[1] : u < 0.35 ? HAY[3] : HAY[2]);
        }
      }
      img.fillRect(7, 9, 2, 2, '#3a2418');
    },
  });
}

function signpost() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14.5, 3, 1),
    draw: (img) => {
      img.fillRect(7, 6, 2, 9, WOOD[2]);
      img.fillRect(2, 2, 12, 6, WOOD[3]);
      img.hline(2, 13, 2, WOOD[4]);
      img.hline(2, 13, 7, WOOD[1]);
      img.hline(4, 11, 4, WOOD[1]);
      img.hline(4, 9, 5, WOOD[1]);
    },
  });
}

function lamppost() {
  return compose(16, 32, {
    shadow: ellipseShadow(8, 30, 4, 1.2),
    draw: (img) => {
      img.fillRect(7, 9, 2, 21, '#3a3a4a');
      img.vline(7, 9, 29, '#5a5a6e');
      img.fillRect(5, 28, 6, 2, '#3a3a4a');
      img.fillRect(4, 2, 8, 7, '#3a3a4a');
      img.fillRect(5, 3, 6, 5, GOLD[3]);
      img.set(5, 3, '#ffffff');
      img.hline(5, 10, 7, GOLD[2]);
      img.hline(3, 12, 1, '#3a3a4a');
    },
  });
}

function bench() {
  return compose(32, 16, {
    shadow: ellipseShadow(16, 14, 14, 1.6),
    draw: (img) => {
      img.fillRect(3, 2, 26, 3, WOOD[3]);
      img.hline(3, 28, 2, WOOD[4]);
      img.fillRect(3, 7, 26, 3, WOOD[2]);
      img.hline(3, 28, 7, WOOD[3]);
      for (const x of [5, 25]) {
        img.fillRect(x, 5, 2, 9, WOOD[1]);
      }
    },
  });
}

function scarecrow() {
  return compose(16, 32, {
    shadow: ellipseShadow(8, 30, 4, 1.2),
    draw: (img) => {
      img.fillRect(7, 12, 2, 18, WOOD[2]);
      img.fillRect(1, 13, 14, 2, WOOD[2]);
      img.fillRect(4, 12, 8, 9, '#4a6ab0');
      img.fillRect(4, 12, 8, 2, '#6a8ad0');
      img.vline(8, 14, 20, '#2e4a8a');
      for (const [x, y] of [[1, 15], [14, 15], [5, 21], [10, 21]]) img.set(x, y, HAY[3]);
      img.fillEllipse(8, 8, 3.5, 3.5, '#f0d8a8');
      img.set(7, 8, OUTLINE);
      img.set(9, 8, OUTLINE);
      img.hline(7, 9, 10, '#a85a3a');
      img.fillRect(3, 4, 10, 2, HAY[2]);
      img.fillRect(5, 1, 6, 4, HAY[2]);
      img.hline(5, 10, 3, ROOF_RED[2]);
    },
  });
}

function fruitBasket() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 6, 1.6),
    draw: (img) => {
      for (let y = 7; y <= 13; y++) {
        const half = 6 - (y - 7) * 0.4;
        img.hline(Math.round(8 - half), Math.round(7 + half), y, y % 2 ? HAY[1] : HAY[2]);
      }
      for (const [x, y, k] of [[3, 5, 'apple'], [7, 4, 'apple'], [10, 5, 'orange'], [5, 3, 'peach']]) {
        const F = FRUIT[k];
        img.fillRect(x, y, 3, 3, F[1]);
        img.set(x, y, F[3]);
        img.set(x + 2, y + 2, F[0]);
      }
    },
  });
}

function pumpkin() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 6, 1.6),
    draw: (img) => {
      img.shadedEllipse(8, 10, 6, 4, ['#a04a10', '#d8701c', '#f0942e', '#ffc060']);
      img.vline(6, 7, 13, '#a04a10');
      img.vline(10, 7, 13, '#a04a10');
      img.fillRect(7, 4, 2, 3, GRASS.deep);
      img.set(9, 5, GRASS.dark);
    },
  });
}

function cabbage() {
  return compose(16, 16, {
    draw: (img) => {
      img.shadedEllipse(8, 10, 5, 3.5, ['#2c6e38', '#5aa845', '#8fd06a', '#c4ec9a']);
      img.line(8, 8, 8, 12, '#3f8c3c');
      img.set(5, 9, '#c4ec9a');
    },
  });
}

function dock() {
  // One 32x16 segment of a dock running north-south; planks run east-west.
  return compose(32, 16, {
    draw: (img) => {
      for (let y = 0; y < 16; y++) {
        const p = y % 4;
        const c = p === 3 ? WOOD[0] : p === 0 ? WOOD[4] : WOOD[3];
        img.hline(2, 29, y, c);
        if (p === 1 && y % 8 === 1) img.set(6, y, WOOD[1]);
        if (p === 2 && y % 8 === 6) img.set(24, y, WOOD[1]);
      }
      img.vline(2, 0, 15, WOOD[1]);
      img.vline(29, 0, 15, WOOD[1]);
    },
    outline: '#3a2418',
  });
}

/** One 16x32 segment of a bridge running east-west; planks run north-south. */
function bridge() {
  return compose(16, 32, {
    draw: (img) => {
      for (let x = 0; x < 16; x++) {
        const p = x % 4;
        img.vline(x, 2, 29, p === 3 ? WOOD[0] : p === 0 ? WOOD[4] : WOOD[3]);
      }
      img.hline(0, 15, 2, WOOD[1]);
      img.hline(0, 15, 29, WOOD[1]);
    },
    outline: '#3a2418',
  });
}

function dockPost() {
  return compose(16, 16, {
    draw: (img) => {
      img.fillRect(6, 3, 4, 11, WOOD[2]);
      img.vline(6, 3, 13, WOOD[3]);
      img.fillEllipse(8, 3.5, 2, 1.2, WOOD[4]);
      img.hline(5, 10, 13, '#7cc4e8');
    },
  });
}

// --- village flora and garden things ---------------------------------------------

/** A pale-barked birch (32x48) with a loose, light crown. */
function birchTree() {
  return compose(32, 48, {
    shadow: ellipseShadow(16, 45, 9, 3),
    draw: (img) => {
      img.fillRect(14, 24, 4, 22, '#e8e6dc');
      img.vline(17, 24, 45, '#b9b8b0');
      for (const [x, y] of [[14, 30], [16, 34], [14, 38], [15, 42]]) img.hline(x, x + 1, y, '#4a4440');
      lumps(img, [
        [10, 26, 6, 6, -0.15],
        [22, 25, 6, 6, -0.15],
        [16, 18, 11, 11],
        [12, 11, 6, 6, 0.05],
        [19, 8, 6.5, 6.5, 0.1],
      ], LEAF_CHERRY);
    },
  });
}

function stems(img, list) {
  for (const [x, top] of list) {
    img.vline(x, top, 14, GRASS.deep);
    img.set(x - 1, 13, GRASS.dark);
    img.set(x + 1, 12, GRASS.light);
  }
}

/** Tall flower spikes: lavender or foxgloves. */
function spikes(P) {
  return compose(16, 16, {
    draw: (img) => {
      const list = [[3, 5], [6, 2], [9, 4], [12, 1], [14, 6]];
      stems(img, list);
      for (const [x, top] of list) {
        for (let y = top; y < top + 7; y++) {
          img.set(x, y, P[(y - top) % 3 === 0 ? 2 : 1]);
          if (y > top + 1) img.set(x + ((y & 1) ? 1 : -1), y, P[y & 1 ? 0 : 1]);
        }
      }
    },
    outline: null,
  });
}

function daisies() {
  return compose(16, 16, {
    draw: (img) => {
      const list = [[3, 7], [8, 4], [12, 8], [6, 11], [13, 12]];
      for (const [x, y] of list) {
        img.vline(x, y + 1, y + 3, GRASS.deep);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) img.set(x + dx, y + dy, dy > 0 ? '#d4d8e4' : '#ffffff');
        img.set(x, y, GOLD[2]);
      }
    },
    outline: null,
  });
}

function irises() {
  return compose(16, 16, {
    draw: (img) => {
      const list = [[4, 5], [8, 2], [12, 6]];
      for (const [x, y] of list) {
        img.line(x - 2, y + 4, x, 14, GRASS.light);
        img.line(x + 2, y + 5, x, 14, GRASS.dark);
        img.vline(x, y + 2, 14, GRASS.deep);
        img.paint(['.b.', 'bcb', 'aga'], { a: FLOWERS.blue[0], b: FLOWERS.blue[1], c: FLOWERS.blue[2], g: GOLD[2] }, x - 1, y - 1);
      }
    },
    outline: null,
  });
}

function fern() {
  return compose(16, 16, {
    draw: (img) => {
      for (const [dx, dy, tone] of [[-6, -4, GRASS.dark], [6, -4, GRASS.deep], [-4, -9, GRASS.light], [4, -9, GRASS.dark], [0, -11, GRASS.light]]) {
        for (let k = 0; k <= 10; k++) {
          const t = k / 10;
          const x = Math.round(8 + dx * t);
          const y = Math.round(14 + dy * Math.sin(t * Math.PI * 0.6));
          img.set(x, y, tone);
          if (k % 2 && k < 9) { img.set(x - 1, y + 1, tone); img.set(x + 1, y - 1, tone); }
        }
      }
    },
    outline: null,
  });
}

/** A bush in bloom. */
function bloomBush(P) {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14, 7, 2),
    draw: (img) => {
      lumps(img, [[4.5, 11, 4, 3.5, -0.1], [11.5, 11, 4, 3.5, -0.1], [8, 9.5, 6.5, 5], [8, 6.5, 4.5, 3.5, 0.1]], BUSH);
      for (const [x, y] of [[4, 8], [8, 4], [10, 8], [6, 11], [12, 11]]) {
        img.fillRect(x - 1, y, 3, 2, P[1]);
        img.hline(x - 1, x, y, P[2]);
        img.set(x + 1, y + 1, P[0]);
      }
    },
  });
}

/** White picket garden fence, one tile wide. */
function picket() {
  return compose(16, 16, {
    draw: (img) => {
      img.hline(0, 15, 8, '#dfe3ea');
      img.hline(0, 15, 12, '#c3c8d4');
      for (const x of [1, 5, 9, 13]) {
        img.fillRect(x, 5, 2, 10, '#ffffff');
        img.vline(x + 1, 6, 14, '#cfd4de');
        img.set(x, 4, '#ffffff');
      }
    },
  });
}

function mailbox() {
  return compose(16, 16, {
    shadow: ellipseShadow(8, 14.5, 3, 1),
    draw: (img) => {
      img.fillRect(7, 8, 2, 7, WOOD[2]);
      img.fillRect(4, 3, 8, 5, ROOF_BLUE[3]);
      img.hline(5, 10, 2, ROOF_BLUE[4]);
      img.hline(4, 11, 7, ROOF_BLUE[1]);
      img.vline(12, 2, 5, FLOWERS.red[1]);
    },
  });
}

function stepstones() {
  return compose(16, 16, {
    draw: (img) => {
      for (const [x, y, rx] of [[5, 4, 3.5], [11, 8, 3.5], [5, 13, 3]]) {
        img.fillEllipse(x, y + 0.7, rx, 2, STONE[1]);
        img.fillEllipse(x, y, rx, 1.8, STONE[3]);
      }
    },
    outline: null,
  });
}

// --- action button icons (40x40, shown on phones) ----------------------------------

const CREAM = '#fff3dc';

/** A fruit tree rocking from side to side, with an apple coming loose. */
export function shakeIcon() {
  const img = compose(40, 40, {
    draw: (layer) => {
      trunk(layer, 17, 21, 6, 15);
      lumps(layer, [
        [13, 18, 6.5, 5, -0.15],
        [27, 18, 6.5, 5, -0.15],
        [20, 20, 7.5, 4.5, -0.2],
        [20, 12.5, 12, 9],
        [14, 9, 6.5, 5.5, 0.05],
        [26, 9, 6.5, 5.5, 0.05],
        [20, 6.5, 7, 5, 0.1],
      ], LEAF);
    },
  });
  const apple = miniApple();
  for (const [x, y] of [[11, 7], [21, 4], [18, 13]]) img.blit(apple, x, y);
  img.blit(apple, 27, 23); // on its way down
  // Curved motion marks either side.
  const marks = new Img(40, 40);
  for (const side of [0, 1]) {
    for (const [x, y] of [[5, 7], [4, 8], [3, 9], [3, 10], [3, 11], [3, 12], [3, 13], [4, 14], [5, 15]]) marks.set(side ? 39 - x : x, y, CREAM);
    for (const [x, y] of [[1, 9], [0, 10], [0, 11], [0, 12], [1, 13]]) marks.set(side ? 39 - x : x, y, CREAM);
  }
  img.blit(marks, 0, 0);
  return img;
}

/** A 7x8 apple with its outline. */
function miniApple() {
  return compose(8, 8, {
    draw: (img) => img.paint(['..sl..', '.bcbb.', 'bchbbd', 'bccbbd', 'bbbbdd', '.bddd.'], fruitTones('apple'), 1, 1),
  });
}

/** The basket on the action icons, in the lower half of a 40x40 picture. */
function iconBasket() {
  return compose(40, 40, {
    draw: (layer) => {
      for (let y = 23; y <= 36; y++) {
        const half = 15 - (y - 23) * 0.32;
        for (let x = Math.round(20 - half); x < Math.round(20 + half); x++) {
          const weave = (Math.floor(x / 3) + Math.floor((y - 23) / 3)) % 2;
          layer.set(x, y, y % 3 === 1 ? HAY[0] : HAY[weave ? 2 : 1]);
        }
      }
      layer.fillRect(3, 21, 34, 3, HAY[2]);
      layer.hline(3, 36, 21, HAY[3]);
      layer.hline(3, 36, 23, HAY[0]);
    },
  });
}

/** An apple dropping into a woven basket that already holds fruit. */
export function pickUpIcon() {
  const img = new Img(40, 40);
  const fruit = (kind, x, y) => img.blit(fruitSprite(kind), x, y);
  fruit('orange', 6, 14);
  fruit('pear', 22, 13);
  fruit('apple', 14, 15);
  const basket = iconBasket();
  img.blit(basket, 0, 0);
  fruit('apple', 14, 1);
  // Falling marks beside the apple.
  for (const x of [10, 29]) img.vline(x, 2, 7, CREAM);
  for (const x of [7, 32]) img.vline(x, 5, 9, CREAM);
  return img;
}

/** Fruit falling out of the basket: the touch button's "drop" picture. */
export function dropIcon() {
  const img = new Img(40, 40);
  const fruit = (kind, x, y) => img.blit(fruitSprite(kind), x, y);
  fruit('orange', 9, 0);
  fruit('apple', 19, 0);
  img.blit(iconBasket(), 0, -14);
  fruit('pear', 3, 26);
  fruit('apple', 14, 28);
  fruit('peach', 25, 26);
  return img;
}

// --- registry -------------------------------------------------------------------

export function buildObjectSprites() {
  const s = {};
  for (const k of ['apple', 'orange', 'pear', 'cherry', 'peach']) s[`tree_${k}`] = fruitTree(k);
  for (const k of ['apple', 'orange', 'pear', 'cherry', 'peach']) s[`great_${k}`] = greatTree(k);
  for (const k of ['orange', 'peach']) s[`triple_${k}`] = tripleTree(k);
  for (const k of ['apple', 'orange', 'pear', 'cherry', 'peach']) s[`fruit_${k}`] = fruitSprite(k);
  s.fruit_icon = fruitIcon();
  s.fruit_shadow = fruitShadow();
  s.tree_oak = oakTree();
  s.tree_pine = pineTree(0);
  s.tree_pine_b = pineTree(1);
  s.bush = bush(false);
  s.bush_berry = bush(true);
  s.bush_large = bushLarge();
  s.rock_small = rockSmall();
  s.rock_large = rockLarge(false);
  s.rock_mossy = rockLarge(true);
  s.pebbles = pebbles();
  s.stump = stump();
  s.log = log();
  for (const c of ['red', 'yellow', 'blue', 'white', 'pink', 'purple']) s[`flowers_${c}`] = flowerPatch(c);
  s.tulips = tulips();
  s.sunflower = sunflower();
  s.mushrooms = mushrooms();
  s.grass_tuft = grassTuft();
  s.reeds = reeds();
  s.lilypad = lilyPad(false);
  s.lilypad_flower = lilyPad(true);
  for (const c of ['white', 'yellow', 'pink']) for (const f of [0, 1]) s[`butterfly_${c}_${f}`] = butterfly(c, f);
  for (let m = 0; m < 16; m++) s[`fence_${m}`] = fence(m);
  for (let m = 0; m < 16; m++) s[`hedge_${m}`] = hedge(m);
  s.cottage_red = cottage(ROOF_RED);
  s.cottage_blue = cottage(ROOF_BLUE);
  s.cottage_green = cottage([...ROOF_GREEN, '#86cc94']);
  s.cottage_gold = cottage(['#6e4414', '#9a661e', '#c98d2c', '#e4b04a', '#f6d27c']);
  s.tree_birch = birchTree();
  s.lavender = spikes(FLOWERS.purple);
  s.foxgloves = spikes(FLOWERS.pink);
  s.daisies = daisies();
  s.irises = irises();
  s.fern = fern();
  s.bush_rose = bloomBush(FLOWERS.red);
  s.bush_hydrangea = bloomBush(FLOWERS.blue);
  s.picket = picket();
  s.mailbox = mailbox();
  s.stepstones = stepstones();
  s.barn = barn();
  s.shed = shed();
  s.windmill = windmillBase();
  for (let f = 0; f < 4; f++) s[`windmill_blades_${f}`] = windmillBlades(f * 22.5);
  s.well = well();
  s.market_stall = marketStall();
  s.haybale = haybale();
  s.crate = crate();
  s.barrel = barrel();
  s.beehive = beehive();
  s.signpost = signpost();
  s.lamppost = lamppost();
  s.bench = bench();
  s.scarecrow = scarecrow();
  s.fruit_basket = fruitBasket();
  s.pumpkin = pumpkin();
  s.cabbage = cabbage();
  s.dock = dock();
  s.bridge = bridge();
  s.dock_post = dockPost();
  return s;
}

/** Shelf-pack sprites into one atlas image + Phaser JSON hash. */
export function packAtlas(sprites, imageName, maxWidth = 512, pad = 2) {
  const entries = Object.entries(sprites).sort((a, b) => b[1].h - a[1].h || b[1].w - a[1].w);
  let x = pad;
  let y = pad;
  let shelfH = 0;
  const placed = [];
  for (const [name, img] of entries) {
    if (x + img.w + pad > maxWidth) {
      x = pad;
      y += shelfH + pad;
      shelfH = 0;
    }
    placed.push({ name, img, x, y });
    x += img.w + pad;
    shelfH = Math.max(shelfH, img.h);
  }
  const height = y + shelfH + pad;
  const atlas = new Img(maxWidth, height);
  const frames = {};
  for (const { name, img, x: px, y: py } of placed) {
    atlas.blit(img, px, py);
    frames[name] = {
      frame: { x: px, y: py, w: img.w, h: img.h },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: img.w, h: img.h },
      sourceSize: { w: img.w, h: img.h },
    };
  }
  return {
    image: atlas,
    json: { frames, meta: { app: 'sweet-day-o asset generator', image: imageName, format: 'RGBA8888', size: { w: maxWidth, h: height }, scale: '1' } },
  };
}
