// A tiny pixel canvas with the drawing primitives used by the asset generator.
// Everything is integer-pixel; there is no anti-aliasing anywhere.

/** Parse '#rrggbb' or '#rrggbbaa' into [r, g, b, a]. */
export function rgba(hex) {
  if (Array.isArray(hex)) return hex;
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const a = h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255;
  return [r, g, b, a];
}

// 4x4 Bayer matrix, used for ordered dithering between two tones.
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
export function bayer(x, y) {
  return (BAYER4[y & 3][x & 3] + 0.5) / 16;
}

/** Deterministic integer hash → [0, 1). */
export function hash01(...n) {
  let h = 2166136261;
  for (const v of n) {
    h ^= v | 0;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

export class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
  }

  inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    if (!this.inBounds(x, y)) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  alpha(x, y) {
    if (!this.inBounds(x, y)) return 0;
    return this.data[(y * this.w + x) * 4 + 3];
  }

  /** Set a pixel. Colors with alpha < 255 are blended over the existing pixel. */
  set(x, y, color) {
    x |= 0;
    y |= 0;
    if (!this.inBounds(x, y) || color == null) return;
    const [r, g, b, a] = rgba(color);
    const i = (y * this.w + x) * 4;
    if (a >= 255 || this.data[i + 3] === 0) {
      this.data[i] = r;
      this.data[i + 1] = g;
      this.data[i + 2] = b;
      this.data[i + 3] = a;
      return;
    }
    const t = a / 255;
    this.data[i] = Math.round(this.data[i] * (1 - t) + r * t);
    this.data[i + 1] = Math.round(this.data[i + 1] * (1 - t) + g * t);
    this.data[i + 2] = Math.round(this.data[i + 2] * (1 - t) + b * t);
    this.data[i + 3] = Math.max(this.data[i + 3], a);
  }

  clear(x, y) {
    if (!this.inBounds(x, y)) return;
    this.data.fill(0, (y * this.w + x) * 4, (y * this.w + x) * 4 + 4);
  }

  fillRect(x, y, w, h, color) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, color);
  }

  hline(x0, x1, y, color) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.set(x, y, color);
  }

  vline(x, y0, y1, color) {
    for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) this.set(x, y, color);
  }

  line(x0, y0, x1, y1, color) {
    let dx = Math.abs(x1 - x0);
    let dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }

  /** Visit every pixel center inside an ellipse centered at (cx, cy). */
  forEllipse(cx, cy, rx, ry, fn) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx;
        const ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) fn(x, y, nx, ny);
      }
    }
  }

  fillEllipse(cx, cy, rx, ry, color) {
    this.forEllipse(cx, cy, rx, ry, (x, y) => this.set(x, y, color));
  }

  /**
   * Fill an ellipse with light-from-top-left shading using a list of tones
   * (darkest first). Ordered dithering blends neighbouring tones.
   */
  shadedEllipse(cx, cy, rx, ry, tones, opts = {}) {
    const lx = opts.lightX ?? -0.55;
    const ly = opts.lightY ?? -0.75;
    const bias = opts.bias ?? 0;
    const dither = opts.dither ?? true;
    this.forEllipse(cx, cy, rx, ry, (x, y, nx, ny) => {
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let light = -(nx * lx + ny * ly) * 0.55 + nz * 0.55 + bias; // ~[-0.5, 1.1]
      light = Math.min(0.999, Math.max(0, (light + 0.15) / 1.1));
      const f = light * (tones.length - 1);
      let idx = Math.floor(f);
      if (dither && f - idx > bayer(x, y)) idx++;
      this.set(x, y, tones[Math.min(tones.length - 1, idx)]);
    });
  }

  /** Draw a 1px outline around all opaque pixels (on transparent neighbours). */
  outline(color, { diagonals = false, skipBottom = false } = {}) {
    const marks = [];
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (this.alpha(x, y) > 0) continue;
        const n =
          this.alpha(x - 1, y) > 128 ||
          this.alpha(x + 1, y) > 128 ||
          (!skipBottom && this.alpha(x, y - 1) > 128) ||
          this.alpha(x, y + 1) > 128 ||
          (diagonals &&
            (this.alpha(x - 1, y - 1) > 128 ||
              this.alpha(x + 1, y - 1) > 128 ||
              this.alpha(x - 1, y + 1) > 128 ||
              this.alpha(x + 1, y + 1) > 128));
        if (n) marks.push([x, y]);
      }
    }
    for (const [x, y] of marks) this.set(x, y, color);
  }

  /** Copy another image onto this one. */
  blit(src, dx, dy, { flipX = false, sx = 0, sy = 0, sw = src.w, sh = src.h } = {}) {
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const srcX = flipX ? sx + sw - 1 - x : sx + x;
        const c = src.get(srcX, sy + y);
        if (c[3] === 0) continue;
        this.set(dx + x, dy + y, c);
      }
    }
  }

  /** Paint ASCII pixel art. `palette` maps characters to colors; '.' and ' ' are transparent. */
  paint(rows, palette, dx = 0, dy = 0, { flipX = false } = {}) {
    const width = Math.max(...rows.map((r) => r.length));
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const color = palette[ch];
        if (color === undefined) throw new Error(`Unknown palette char '${ch}'`);
        this.set(dx + (flipX ? width - 1 - x : x), dy + y, color);
      }
    });
  }

  /** Return a nearest-neighbour upscaled copy (used for previews only). */
  scaled(f) {
    const out = new Img(this.w * f, this.h * f);
    for (let y = 0; y < out.h; y++)
      for (let x = 0; x < out.w; x++) {
        const c = this.get(Math.floor(x / f), Math.floor(y / f));
        const i = (y * out.w + x) * 4;
        out.data.set(c, i);
      }
    return out;
  }
}
