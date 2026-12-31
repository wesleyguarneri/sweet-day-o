// Ground tileset: grass, dual-grid (corner based) autotiles for dirt, cobble,
// farmland and two animation frames of water.
//
// Dual-grid autotiling: terrain is sampled at tile *centres*; the display grid
// is offset by half a tile, so each display tile sits between four samples.
// Its 4-bit mask (TL=1, TR=2, BL=4, BR=8) selects one of 16 shapes. The shape
// itself is the 0.5 contour of the bilinear interpolation of the four corners
// plus a small periodic wobble — the game's collision code uses the *same*
// formula (src/world/TerrainField.ts) so water collision matches the art.

import { Img, hash01 } from './canvas.mjs';
import { GRASS, DIRT, COBBLE, SOIL, WATER, FLOWERS } from './palette.mjs';

export const TILE = 16;
export const COLUMNS = 16;
export const ROWS = 7;
// Layout (index = row * 16 + col) — mirrored in src/world/tileset.ts
//   row 0: grass variants 0..7, meadow (flowery) grass variants 8..15
//   row 1: dirt masks 0..15     row 2: cobble masks 0..15
//   row 3: soil masks 0..15     row 4: water frame A masks 0..15
//   row 5: water frame B masks  row 6: alternate full tiles (dirt×3, cobble×3, soil×2,
//          water A×3, water B×3)

export function cornerValue(mask, u, v) {
  const tl = mask & 1 ? 1 : 0;
  const tr = mask & 2 ? 1 : 0;
  const bl = mask & 4 ? 1 : 0;
  const br = mask & 8 ? 1 : 0;
  return tl * (1 - u) * (1 - v) + tr * u * (1 - v) + bl * (1 - u) * v + br * u * v;
}

/** Periodic edge wobble (must match TerrainField.edgeWobble in the game). */
export function edgeWobble(u, v) {
  return 0.03 * Math.sin(Math.PI * 2 * u) + 0.03 * Math.sin(Math.PI * 2 * v + 1.3);
}

function insideFn(mask) {
  return (px, py) => {
    const x = Math.min(TILE - 1, Math.max(0, px));
    const y = Math.min(TILE - 1, Math.max(0, py));
    const u = (x + 0.5) / TILE;
    const v = (y + 0.5) / TILE;
    return cornerValue(mask, u, v) >= 0.5 + edgeWobble(u, v);
  };
}

/** Distance (1..max+1) to the first outside pixel when stepping (dx, dy). */
function distTo(inside, px, py, dx, dy, max) {
  for (let k = 1; k <= max; k++) {
    const x = px + dx * k;
    const y = py + dy * k;
    // Steps beyond the tile only count as "outside" if the clamped sample is.
    if (!inside(x, y)) return k;
    if (x < 0 || y < 0 || x >= TILE || y >= TILE) return max + 1;
  }
  return max + 1;
}

function edgeInfo(inside, px, py, max = 3) {
  return {
    up: distTo(inside, px, py, 0, -1, max),
    down: distTo(inside, px, py, 0, 1, max),
    left: distTo(inside, px, py, -1, 0, max),
    right: distTo(inside, px, py, 1, 0, max),
  };
}

// --- painters -----------------------------------------------------------------

function paintDirt(img, ox, oy, mask, variant) {
  const inside = insideFn(mask);
  for (let py = 0; py < TILE; py++) {
    for (let px = 0; px < TILE; px++) {
      if (!inside(px, py)) continue;
      const e = edgeInfo(inside, px, py);
      const side = Math.min(e.left, e.right, e.down);
      let c = DIRT[2];
      const h = hash01(px, py, 11 + variant * 7);
      if (h < 0.08) c = DIRT[3];
      else if (h < 0.11) c = DIRT[1];
      if (e.up === 1) c = DIRT[0];
      else if (e.up === 2) c = DIRT[1];
      else if (side === 1) c = DIRT[1];
      img.set(ox + px, oy + py, c);
    }
  }
  // A few pebbles in the interior.
  for (let i = 0; i < 3; i++) {
    const px = 2 + Math.floor(hash01(mask, i, 3 + variant) * 12);
    const py = 3 + Math.floor(hash01(i, mask, 5 + variant) * 11);
    if (hash01(px, py, variant, 99) < 0.55) continue;
    const e = edgeInfo(inside, px, py);
    if (Math.min(e.up, e.down, e.left, e.right) < 3) continue;
    img.set(ox + px, oy + py, DIRT[4]);
    img.set(ox + px + 1, oy + py, DIRT[3]);
    img.set(ox + px, oy + py + 1, DIRT[1]);
    img.set(ox + px + 1, oy + py + 1, DIRT[1]);
  }
}

function paintCobble(img, ox, oy, mask, variant) {
  const inside = insideFn(mask);
  for (let py = 0; py < TILE; py++) {
    for (let px = 0; px < TILE; px++) {
      if (!inside(px, py)) continue;
      const e = edgeInfo(inside, px, py);
      const row = Math.floor(py / 4);
      const shift = row % 2 ? 2 : 0;
      const col = Math.floor((px + shift) / 4);
      const lx = (px + shift) % 4;
      const ly = py % 4;
      let c;
      if (ly === 3 || lx === 3) c = COBBLE[1];
      else {
        const shade = hash01(row, col & 3, 41 + variant);
        c = shade < 0.35 ? COBBLE[2] : shade < 0.85 ? COBBLE[3] : COBBLE[2];
        if (lx === 0 && ly === 0) c = COBBLE[4];
        if (ly === 2 && lx === 2) c = COBBLE[2];
      }
      if (e.up === 1 || e.left === 1 || e.right === 1 || e.down === 1) c = COBBLE[0];
      else if (e.up === 2) c = COBBLE[1];
      img.set(ox + px, oy + py, c);
    }
  }
}

function paintSoil(img, ox, oy, mask, variant) {
  const inside = insideFn(mask);
  for (let py = 0; py < TILE; py++) {
    for (let px = 0; px < TILE; px++) {
      if (!inside(px, py)) continue;
      const e = edgeInfo(inside, px, py);
      const band = py % 4;
      let c = [SOIL[3], SOIL[2], SOIL[1], SOIL[0]][band];
      if (band === 1 && hash01(px, py, 61 + variant) < 0.12) c = SOIL[3];
      if (e.up === 1 || e.left === 1 || e.right === 1) c = SOIL[0];
      else if (e.down === 1) c = SOIL[1];
      img.set(ox + px, oy + py, c);
    }
  }
}

const GLINT_SETS = [
  [[3, 4], [10, 10]],
  [[5, 6]],
  [[11, 3], [2, 11]],
  [],
];

function paintWater(img, ox, oy, mask, frame, glintSet = 0) {
  const inside = insideFn(mask);
  for (let py = 0; py < TILE; py++) {
    for (let px = 0; px < TILE; px++) {
      if (!inside(px, py)) continue;
      const e = edgeInfo(inside, px, py);
      const any = Math.min(e.up, e.down, e.left, e.right);
      let c = WATER.base;
      if (any === 1) c = WATER.edge;
      else if (e.up <= 3) c = WATER.deep;
      else if (any === 2) c = WATER.shallow;
      img.set(ox + px, oy + py, c);
    }
  }
  // Sparkles: short horizontal glints that drift between frames.
  const glints = GLINT_SETS[glintSet];
  glints.forEach(([gx, gy], i) => {
    const x = gx + (frame === 0 ? 0 : i % 2 ? 1 : -1);
    const y = gy + (frame === 0 ? 0 : 1);
    const len = 2 + ((i + frame) % 2);
    for (let k = 0; k < len; k++) {
      const px = x + k;
      if (px < 0 || px >= TILE) continue;
      const ee = edgeInfo(inside, px, y);
      if (!inside(px, y) || Math.min(ee.up, ee.down, ee.left, ee.right) < 3) continue;
      img.set(ox + px, oy + y, k === 0 && (i + frame) % 3 === 0 ? WATER.foam : WATER.sparkle);
    }
  });
  // Foam flecks along the lower shoreline.
  for (let px = 0; px < TILE; px++) {
    for (let py = 0; py < TILE; py++) {
      if (!inside(px, py)) continue;
      const e = edgeInfo(inside, px, py);
      if (e.down === 2 && (px + frame * 2) % 5 === 0) img.set(ox + px, oy + py, WATER.foam);
    }
  }
}

function paintGrass(img, ox, oy, variant, meadow) {
  img.fillRect(ox, oy, TILE, TILE, GRASS.base);
  for (let py = 0; py < TILE; py++)
    for (let px = 0; px < TILE; px++) {
      const h = hash01(px, py, variant, meadow ? 7 : 3);
      if (h < 0.025) img.set(ox + px, oy + py, GRASS.light);
      else if (h < 0.04) img.set(ox + px, oy + py, GRASS.dark);
    }
  const tufts = variant === 0 ? 0 : 1 + (variant % 3);
  for (let i = 0; i < tufts; i++) {
    const x = 2 + Math.floor(hash01(variant, i, 21) * 11);
    const y = 3 + Math.floor(hash01(i, variant, 23) * 11);
    // A small three-blade tuft.
    img.set(ox + x, oy + y, GRASS.dark);
    img.set(ox + x, oy + y - 1, GRASS.dark);
    img.set(ox + x - 1, oy + y, GRASS.dark);
    img.set(ox + x + 1, oy + y, GRASS.dark);
    img.set(ox + x + 2, oy + y - 1, GRASS.dark);
    img.set(ox + x + 1, oy + y - 1, GRASS.light);
    img.set(ox + x - 1, oy + y - 1, GRASS.light);
    img.set(ox + x + 2, oy + y - 2, GRASS.light);
  }
  if (meadow) {
    const colors = [FLOWERS.white, FLOWERS.yellow, FLOWERS.pink, FLOWERS.white];
    const n = 2 + (variant % 3);
    for (let i = 0; i < n; i++) {
      const x = 1 + Math.floor(hash01(variant, i, 31) * 13);
      const y = 1 + Math.floor(hash01(i, variant, 37) * 13);
      const pal = colors[(i + variant) % colors.length];
      img.set(ox + x, oy + y + 1, GRASS.dark);
      img.set(ox + x, oy + y, pal[1]);
      if ((i + variant) % 2) {
        img.set(ox + x + 1, oy + y, pal[2]);
        img.set(ox + x, oy + y - 1, pal[2]);
      }
    }
  }
}

/** Build the extruded tileset (margin 1, spacing 2) so tiles never bleed. */
export function buildTileset() {
  const raw = new Img(COLUMNS * TILE, ROWS * TILE);
  for (let v = 0; v < 8; v++) paintGrass(raw, v * TILE, 0, v, false);
  for (let v = 0; v < 8; v++) paintGrass(raw, (8 + v) * TILE, 0, v + 8, true);
  for (let m = 1; m < 16; m++) {
    paintDirt(raw, m * TILE, 1 * TILE, m, 0);
    paintCobble(raw, m * TILE, 2 * TILE, m, 0);
    paintSoil(raw, m * TILE, 3 * TILE, m, 0);
    paintWater(raw, m * TILE, 4 * TILE, m, 0);
    paintWater(raw, m * TILE, 5 * TILE, m, 1);
  }
  for (let v = 0; v < 3; v++) paintDirt(raw, v * TILE, 6 * TILE, 15, v + 1);
  for (let v = 0; v < 3; v++) paintCobble(raw, (3 + v) * TILE, 6 * TILE, 15, v + 1);
  for (let v = 0; v < 2; v++) paintSoil(raw, (6 + v) * TILE, 6 * TILE, 15, v + 1);
  for (let v = 0; v < 3; v++) {
    paintWater(raw, (8 + v) * TILE, 6 * TILE, 15, 0, v + 1);
    paintWater(raw, (11 + v) * TILE, 6 * TILE, 15, 1, v + 1);
  }

  const STRIDE = TILE + 2;
  const out = new Img(COLUMNS * STRIDE, ROWS * STRIDE);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLUMNS; c++) {
      const dx = c * STRIDE + 1;
      const dy = r * STRIDE + 1;
      for (let y = -1; y <= TILE; y++) {
        for (let x = -1; x <= TILE; x++) {
          const sx = c * TILE + Math.min(TILE - 1, Math.max(0, x));
          const sy = r * TILE + Math.min(TILE - 1, Math.max(0, y));
          const col = raw.get(sx, sy);
          if (col[3]) out.set(dx + x, dy + y, col);
        }
      }
    }
  }
  return { image: out, preview: raw };
}
