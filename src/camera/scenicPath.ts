// Engine-free camera tour for the start menu: a smooth closed loop through a
// list of points (Catmull-Rom spline), travelled at an even speed.

import type { Vec2 } from '../collision/geometry.ts';

const SAMPLES_PER_LEG = 40;

export class ScenicPath {
  /** Total length of the loop (px). */
  readonly length: number;
  private readonly points: Vec2[] = [];
  /** Distance travelled from the start to each sample. */
  private readonly at: number[] = [0];

  constructor(stops: readonly Vec2[]) {
    if (stops.length < 3) throw new Error('A scenic path needs at least 3 stops');
    const n = stops.length;
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [stops[(i + n - 1) % n], stops[i], stops[(i + 1) % n], stops[(i + 2) % n]];
      for (let k = 0; k < SAMPLES_PER_LEG; k++) {
        const t = k / SAMPLES_PER_LEG;
        this.points.push({ x: spline(a.x, b.x, c.x, d.x, t), y: spline(a.y, b.y, c.y, d.y, t) });
      }
    }
    this.points.push({ ...this.points[0] });
    for (let i = 1; i < this.points.length; i++) {
      const p = this.points[i - 1];
      const q = this.points[i];
      this.at.push(this.at[i - 1] + Math.hypot(q.x - p.x, q.y - p.y));
    }
    this.length = this.at[this.at.length - 1];
  }

  /** The point `distance` px along the loop (wraps around). */
  pointAt(distance: number): Vec2 {
    const d = ((distance % this.length) + this.length) % this.length;
    let i = this.at.findIndex((s) => s > d);
    if (i < 1) i = this.points.length - 1;
    const p = this.points[i - 1];
    const q = this.points[i];
    const t = (d - this.at[i - 1]) / (this.at[i] - this.at[i - 1] || 1);
    return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
  }
}

function spline(a: number, b: number, c: number, d: number, t: number): number {
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}
