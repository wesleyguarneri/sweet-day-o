// Hedge walls that turn the open orchard into narrow lanes: hedges line the
// roads, and short hedge walls on a loose lattice divide the fields.
//
// A wall is only planted if everything that could be reached before can still
// be reached afterwards, so no fruit tree or area is ever sealed off.

import { containsPoint, intersects } from '../collision/geometry.ts';
import { fruitOfTree } from '../fruit/fruitCatalog.ts';
import type { MapBuilder } from './MapBuilder.ts';
import { hash2 } from './rng.ts';

/** Lattice spacing in tiles: one of hedge, the rest is lane. */
const PITCH = 4;
/** Share of possible lattice walls that are planted. */
const DENSITY = 0.8;
/** Distance (tiles) from a road's middle to the hedge beside it. */
const ROADSIDE = 2.1;
/** Hedges stay this far (px) from trunks, leaving room to shake and collect. */
const TREE_CLEARANCE = 42;
const HALF = 8;

export type Road = readonly (readonly [number, number])[];

export function plantHedges(b: MapBuilder, roads: readonly Road[], area: { x0: number; y0: number; x1: number; y1: number }): void {
  const trees = b.objects.filter((o) => fruitOfTree(o.kind));
  const allowed = (x: number, y: number): boolean => {
    if (x < area.x0 || y < area.y0 || x > area.x1 || y > area.y1) return false;
    if (!b.tileIsGrass(x, y) || b.isReserved(x, y)) return false;
    const r = b.tileRect(x, y, x + 1, y + 1);
    if (b.isSolid({ x: r.x - 13, y: r.y - 13, w: r.w + 26, h: r.h + 26 })) return false;
    // Keep the dock and its approach clear.
    if (b.walkableOverrides.some((o) => intersects(o, { x: r.x - 24, y: r.y - 24, w: r.w + 48, h: r.h + 48 }))) return false;
    return !trees.some((t) => Math.hypot(t.x - (r.x + 8), t.y - (r.y + 8)) < TREE_CLEARANCE);
  };

  const reach = new Reach(b);
  const plant = (cells: [number, number][]) => {
    const ok = cells.filter(([x, y]) => !b.hasHedge(x, y) && allowed(x, y));
    if (ok.length > 0 && reach.tryBlock(ok)) for (const [x, y] of ok) b.addHedge(x, y);
  };

  // Along the roads, in runs of five tiles with a two-tile opening between.
  for (const road of roads) {
    const runs = new Map<string, [number, number][]>();
    for (let y = area.y0; y <= area.y1; y++) {
      for (let x = area.x0; x <= area.x1; x++) {
        const near = nearestOnRoad(road, x + 0.5, y + 0.5);
        if (near.distance < ROADSIDE || near.distance >= ROADSIDE + 1.05) continue;
        if (near.along % 7 >= 5) continue;
        const key = `${near.side}:${Math.floor(near.along / 7)}`;
        const run = runs.get(key) ?? [];
        run.push([x, y]);
        runs.set(key, run);
      }
    }
    for (const run of runs.values()) plant(run);
  }

  // Lattice walls between the roads.
  for (let y = area.y0; y <= area.y1; y += PITCH) {
    for (let x = area.x0; x <= area.x1; x += PITCH) {
      if (hash2(x, y, 31) < DENSITY) plant(Array.from({ length: PITCH + 1 }, (_, k) => [x + k, y]));
      if (hash2(x, y, 32) < DENSITY) plant(Array.from({ length: PITCH + 1 }, (_, k) => [x, y + k]));
    }
  }
  b.commitHedges(3);
}

function nearestOnRoad(road: Road, x: number, y: number): { distance: number; along: number; side: number } {
  let best = { distance: Infinity, along: 0, side: 1 };
  let walked = 0;
  for (let i = 1; i < road.length; i++) {
    const [ax, ay] = road[i - 1];
    const [bx, by] = road[i];
    const len = Math.hypot(bx - ax, by - ay);
    const ux = (bx - ax) / len;
    const uy = (by - ay) / len;
    const t = Math.max(0, Math.min(len, (x - ax) * ux + (y - ay) * uy));
    const distance = Math.hypot(x - ax - ux * t, y - ay - uy * t);
    if (distance < best.distance) {
      best = { distance, along: walked + t, side: Math.sign(ux * (y - ay) - uy * (x - ax)) || 1 };
    }
    walked += len;
  }
  return best;
}

/** Tracks which half-tile cells can be walked to from the start. */
class Reach {
  private readonly w: number;
  private readonly h: number;
  private readonly blocked: Uint8Array;
  private readonly start: number;
  private reached: number;
  private inside: Uint8Array;

  constructor(b: MapBuilder) {
    this.w = b.w * 2;
    this.h = b.h * 2;
    this.blocked = new Uint8Array(this.w * this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const cx = x * HALF + HALF / 2;
        const cy = y * HALF + HALF / 2;
        // A standing character's box, a touch oversized to be safe.
        const solid = b.isSolid({ x: cx - 6, y: cy - 6, w: 12, h: 8 });
        const dock = b.walkableOverrides.some((r) => containsPoint(r, cx, cy));
        if (solid || (!dock && b.terrainAt(cx, cy, 0.1, ['water']))) this.blocked[y * this.w + x] = 1;
      }
    }
    const s = b.spawnPoints[0];
    this.start = Math.floor(s.y / HALF) * this.w + Math.floor(s.x / HALF);
    const flood = this.flood();
    this.reached = flood.count;
    this.inside = flood.inside;
  }

  /** Block these tiles unless that cuts anything off. */
  tryBlock(tiles: readonly [number, number][]): boolean {
    const changed: number[] = [];
    let lost = 0;
    for (const [tx, ty] of tiles) {
      // One extra cell around the hedge: boxes can't stand flush against it.
      for (let y = ty * 2 - 1; y <= ty * 2 + 2; y++) {
        for (let x = tx * 2 - 1; x <= tx * 2 + 2; x++) {
          const i = y * this.w + x;
          if (this.blocked[i]) continue;
          this.blocked[i] = 1;
          changed.push(i);
          if (this.inside[i]) lost++;
        }
      }
    }
    const flood = this.flood();
    if (flood.count === this.reached - lost) {
      this.reached = flood.count;
      this.inside = flood.inside;
      return true;
    }
    for (const i of changed) this.blocked[i] = 0;
    return false;
  }

  private flood(): { count: number; inside: Uint8Array } {
    const inside = new Uint8Array(this.w * this.h);
    const stack = [this.start];
    inside[this.start] = 1;
    let count = 1;
    while (stack.length > 0) {
      const i = stack.pop() as number;
      const x = i % this.w;
      for (const j of [x > 0 ? i - 1 : -1, x < this.w - 1 ? i + 1 : -1, i - this.w, i + this.w]) {
        if (j < 0 || j >= inside.length || inside[j] || this.blocked[j]) continue;
        inside[j] = 1;
        count++;
        stack.push(j);
      }
    }
    return { count, inside };
  }
}
