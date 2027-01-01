// A binary terrain field (dirt, water, ...) sampled at tile centres.
//
// Rendering uses "dual-grid" autotiles: display tiles are offset by half a
// tile so each one sits between four samples, and its 4-bit corner mask picks
// one of 16 shapes. The shape is the 0.5-contour of a bilinear interpolation
// of the corners plus a small periodic wobble. `containsPoint` evaluates the
// exact same function, so collision with water matches the drawn shoreline.
// (Keep `edgeWobble` in sync with tools/pixel/tiles.mjs.)

import type { Vec2 } from '../collision/geometry.ts';

export function edgeWobble(u: number, v: number): number {
  return 0.03 * Math.sin(Math.PI * 2 * u) + 0.03 * Math.sin(Math.PI * 2 * v + 1.3);
}

export class TerrainField {
  readonly width: number;
  readonly height: number;
  private readonly cells: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.cells = new Uint8Array(width * height);
  }

  get(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.cells[y * this.width + x];
  }

  set(x: number, y: number, value: boolean): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    this.cells[y * this.width + x] = value ? 1 : 0;
  }

  /** Fill an ellipse given in tile units (centre and radii). */
  fillEllipse(cx: number, cy: number, rx: number, ry: number, value = true): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.set(x, y, value);
      }
    }
  }

  fillRect(x0: number, y0: number, x1: number, y1: number, value = true): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, value);
  }

  /** Fill every cell whose sample lies inside the polygon. */
  fillPolygon(points: readonly Vec2[], value = true): void {
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        let inside = false;
        points.forEach((a, i) => {
          const b = points[(i + 1) % points.length];
          if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
        });
        if (inside) this.set(x, y, value);
      }
    }
  }

  /**
   * Stamp a smooth path (Catmull-Rom through the control points) with the
   * given radius, in tile units.
   */
  strokePath(points: Vec2[], radius: number, value = true): void {
    if (points.length === 0) return;
    const pts = [points[0], ...points, points[points.length - 1]];
    for (let i = 1; i < pts.length - 2; i++) {
      const [p0, p1, p2, p3] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]];
      const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const steps = Math.max(2, Math.ceil(len * 4));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        const x =
          0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
        const y =
          0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
        this.fillEllipse(x, y, radius, radius, value);
      }
    }
  }

  /** 4-bit corner mask (TL=1, TR=2, BL=4, BR=8) for display tile (i, j). */
  displayMask(i: number, j: number): number {
    return (
      (this.get(i - 1, j - 1) ? 1 : 0) |
      (this.get(i, j - 1) ? 2 : 0) |
      (this.get(i - 1, j) ? 4 : 0) |
      (this.get(i, j) ? 8 : 0)
    );
  }

  /**
   * Is the world-space point inside the drawn terrain shape?
   * `margin` > 0 shrinks the shape (lets characters step onto the rim).
   */
  containsPoint(worldX: number, worldY: number, tileSize: number, margin = 0): boolean {
    const sx = worldX / tileSize - 0.5;
    const sy = worldY / tileSize - 0.5;
    const i = Math.floor(sx);
    const j = Math.floor(sy);
    const u = sx - i;
    const v = sy - j;
    const tl = this.get(i, j);
    const tr = this.get(i + 1, j);
    const bl = this.get(i, j + 1);
    const br = this.get(i + 1, j + 1);
    if (!(tl | tr | bl | br)) return false;
    const value = tl * (1 - u) * (1 - v) + tr * u * (1 - v) + bl * (1 - u) * v + br * u * v;
    return value >= 0.5 + edgeWobble(u, v) + margin;
  }
}
