// Engine-free pathfinding for guards: A* over a grid of standing spots, then
// smoothed into a few straight legs.

import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { clearLine } from '../collision/sweep.ts';

const CELL = 8;

export class NavGrid {
  private readonly world: CollisionWorld;
  private readonly box: Rect;
  private readonly w: number;
  private readonly h: number;
  private readonly free: Uint8Array;
  private readonly cost: Float32Array;
  private readonly from: Int32Array;
  /** Search number that last wrote / finished each cell (avoids clearing arrays). */
  private readonly seen: Uint32Array;
  private readonly done: Uint32Array;
  private run = 0;

  constructor(world: CollisionWorld, box: Rect) {
    this.world = world;
    this.box = box;
    this.w = Math.floor(world.bounds.w / CELL);
    this.h = Math.floor(world.bounds.h / CELL);
    const n = this.w * this.h;
    this.free = new Uint8Array(n);
    this.cost = new Float32Array(n);
    this.from = new Int32Array(n);
    this.seen = new Uint32Array(n);
    this.done = new Uint32Array(n);
    this.refresh();
  }

  /** Look again at where one can stand, after the world has changed. */
  refresh(): void {
    const { world, box } = this;
    for (let i = 0; i < this.free.length; i++) {
      const p = this.center(i);
      // Half a pixel to spare, so nobody has to stand exactly flush with a wall.
      this.free[i] = world.isBlocked({ x: p.x + box.x - 0.5, y: p.y + box.y - 0.5, w: box.w + 1, h: box.h + 1 }) ? 0 : 1;
    }
  }

  private center(i: number): Vec2 {
    return { x: (i % this.w) * CELL + CELL / 2, y: Math.floor(i / this.w) * CELL + CELL / 2 };
  }

  /** Closest standable cell to `p`, preferring one on the same side of any wall. */
  private nearest(p: Vec2, radius = 4): number {
    const cx = Math.floor(p.x / CELL);
    const cy = Math.floor(p.y / CELL);
    let best = -1;
    let bestScore = Infinity;
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (x < 0 || y < 0 || x >= this.w || y >= this.h) continue;
        const i = y * this.w + x;
        if (!this.free[i]) continue;
        const c = this.center(i);
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d >= bestScore) continue;
        const score = clearLine(this.world, this.box, p, c) ? d : d + 1000;
        if (score < bestScore) {
          best = i;
          bestScore = score;
        }
      }
    }
    return best;
  }

  /** Can one walk straight from `a` to `b`? */
  clear(a: Vec2, b: Vec2): boolean {
    return clearLine(this.world, this.box, a, b, 1);
  }

  /** Straight legs from `a` to `b` (without `a`), or null if there is no way. */
  findPath(a: Vec2, b: Vec2): Vec2[] | null {
    if (clearLine(this.world, this.box, a, b)) return [{ ...b }];
    const start = this.nearest(a);
    const goal = this.nearest(b);
    if (start < 0 || goal < 0) return null;
    const run = ++this.run;
    const { w, free, cost, from, seen, done } = this;
    const gx = goal % w;
    const gy = Math.floor(goal / w);
    const estimate = (i: number) => {
      const dx = Math.abs((i % w) - gx);
      const dy = Math.abs(Math.floor(i / w) - gy);
      return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy);
    };
    const open = new Heap();
    cost[start] = 0;
    from[start] = -1;
    seen[start] = run;
    open.push(start, estimate(start));
    while (open.size > 0) {
      const i = open.pop();
      if (i === goal) return this.smooth(a, b, goal);
      if (done[i] === run) continue;
      done[i] = run;
      const x = i % w;
      const y = Math.floor(i / w);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dy === 0) || x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= this.h) continue;
          const j = i + dy * w + dx;
          if (!free[j] || done[j] === run) continue;
          // No cutting across the corner of an obstacle.
          if (dx !== 0 && dy !== 0 && (!free[i + dx] || !free[i + dy * w])) continue;
          const c = cost[i] + (dx !== 0 && dy !== 0 ? 1.4142 : 1);
          if (seen[j] === run && c >= cost[j]) continue;
          seen[j] = run;
          cost[j] = c;
          from[j] = i;
          open.push(j, c + estimate(j));
        }
      }
    }
    return null;
  }

  private smooth(a: Vec2, b: Vec2, goal: number): Vec2[] {
    const cells: Vec2[] = [];
    for (let i = goal; i >= 0; i = this.from[i]) cells.push(this.center(i));
    cells.reverse();
    const last = cells[cells.length - 1];
    if (clearLine(this.world, this.box, last, b)) cells.push({ ...b });
    const legs: Vec2[] = [];
    let at = a;
    let i = 0;
    while (i < cells.length) {
      // Furthest cell that can be walked to in a straight line.
      let j = i;
      while (j + 1 < cells.length && clearLine(this.world, this.box, at, cells[j + 1])) j++;
      legs.push(cells[j]);
      at = cells[j];
      i = j + 1;
    }
    return legs;
  }
}

/** Minimal binary min-heap of (cell, priority). */
class Heap {
  private readonly items: number[] = [];
  private readonly keys: number[] = [];

  get size(): number {
    return this.items.length;
  }

  push(item: number, key: number): void {
    const { items, keys } = this;
    let i = items.length;
    items.push(item);
    keys.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= key) break;
      items[i] = items[p];
      keys[i] = keys[p];
      i = p;
    }
    items[i] = item;
    keys[i] = key;
  }

  pop(): number {
    const { items, keys } = this;
    const top = items[0];
    const item = items.pop() as number;
    const key = keys.pop() as number;
    const n = items.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && keys[c + 1] < keys[c]) c++;
        if (keys[c] >= key) break;
        items[i] = items[c];
        keys[i] = keys[c];
        i = c;
      }
      items[i] = item;
      keys[i] = key;
    }
    return top;
  }
}
