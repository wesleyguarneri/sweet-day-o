// Engine-agnostic static collision for the overworld.
//
// Solids come in two flavours:
//  * rectangles (tree trunks, rocks, walls, fences ...) stored in a spatial hash
//  * point fields (water) queried along the perimeter of the moving box
// "Walkable overrides" (e.g. a dock over water) cancel field collisions.
//
// Movement is resolved one axis at a time with a binary search for the
// largest free fraction of the step, plus a small corner nudge so characters
// slide around the corners of obstacles instead of snagging on them.

import { type Rect, type Vec2, contains, containsPoint, intersects, offset } from './geometry.ts';

export type SolidTag = 'tree' | 'greattree' | 'solotree' | 'duotree' | 'tripletree' | 'tree3' | 'tree4' | 'rock' | 'building' | 'fence' | 'prop' | 'plant' | 'hedge' | 'boundary' | 'water';

export interface StaticSolid {
  rect: Rect;
  tag: SolidTag;
}

/** Returns true when the world point is solid (e.g. deep water). */
export type SolidPointField = (x: number, y: number) => boolean;

export interface MoveResult {
  /** Distance actually travelled. */
  dx: number;
  dy: number;
  blockedX: boolean;
  blockedY: boolean;
}

export interface CollisionWorldOptions {
  cellSize?: number;
  /** Perimeter sampling step (px) for point fields. */
  fieldSampleStep?: number;
  /** How far (px) a blocked character may be nudged sideways around corners. */
  cornerNudge?: number;
}

export class CollisionWorld {
  readonly bounds: Rect;
  private readonly cellSize: number;
  private readonly fieldStep: number;
  private readonly cornerNudge: number;
  private readonly grid = new Map<number, StaticSolid[]>();
  private readonly solids: StaticSolid[] = [];
  private readonly fields: SolidPointField[] = [];
  private readonly overrides: Rect[] = [];
  private readonly absent = new Set<SolidTag>();

  constructor(bounds: Rect, options: CollisionWorldOptions = {}) {
    this.bounds = bounds;
    this.cellSize = options.cellSize ?? 64;
    this.fieldStep = options.fieldSampleStep ?? 3;
    this.cornerNudge = options.cornerNudge ?? 4;
  }

  get staticSolids(): readonly StaticSolid[] {
    return this.solids;
  }

  get walkableOverrides(): readonly Rect[] {
    return this.overrides;
  }

  addStatic(r: Rect, tag: SolidTag): void {
    const solid = { rect: r, tag };
    this.solids.push(solid);
    this.forCells(r, (key) => {
      let bucket = this.grid.get(key);
      if (!bucket) this.grid.set(key, (bucket = []));
      bucket.push(solid);
    });
  }

  /** Make every solid with this tag vanish, or come back. */
  setPresent(tag: SolidTag, present: boolean): void {
    if (present) this.absent.delete(tag);
    else this.absent.add(tag);
  }

  addField(field: SolidPointField): void {
    this.fields.push(field);
  }

  addWalkableOverride(r: Rect): void {
    this.overrides.push(r);
  }

  /** First static solid overlapping the rect, if any (useful for debugging/tests). */
  findStatic(r: Rect): StaticSolid | undefined {
    let found: StaticSolid | undefined;
    this.forCells(r, (key) => {
      if (found) return;
      for (const s of this.grid.get(key) ?? []) {
        if (intersects(s.rect, r) && !this.absent.has(s.tag)) {
          found = s;
          return;
        }
      }
    });
    return found;
  }

  isPointInField(x: number, y: number): boolean {
    if (this.fields.length === 0) return false;
    for (const o of this.overrides) if (containsPoint(o, x, y)) return false;
    for (const f of this.fields) if (f(x, y)) return true;
    return false;
  }

  /** Is the box blocked? `limit` is an optional extra area the box must stay inside. */
  isBlocked(r: Rect, limit?: Rect | null): boolean {
    if (!contains(this.bounds, r)) return true;
    if (limit && !contains(limit, r)) return true;
    if (this.findStatic(r)) return true;
    if (this.fields.length > 0) {
      const stepsX = Math.max(1, Math.ceil(r.w / this.fieldStep));
      const stepsY = Math.max(1, Math.ceil(r.h / this.fieldStep));
      for (let i = 0; i <= stepsX; i++) {
        const x = r.x + (r.w * i) / stepsX;
        if (this.isPointInField(x, r.y) || this.isPointInField(x, r.y + r.h)) return true;
      }
      for (let j = 1; j < stepsY; j++) {
        const y = r.y + (r.h * j) / stepsY;
        if (this.isPointInField(r.x, y) || this.isPointInField(r.x + r.w, y)) return true;
      }
    }
    return false;
  }

  /**
   * Move a box by (dx, dy), sliding along obstacles. `limit`, if given, is an
   * extra area the box may not leave (used to keep local players together).
   * Callers must only pass a limit that already contains the box.
   */
  move(box: Rect, dx: number, dy: number, limit?: Rect | null): MoveResult {
    // If we somehow start inside something (e.g. a bad spawn), let the
    // character walk out freely rather than trapping it.
    if (this.isBlocked(box)) {
      const clamped = this.clampToBounds(offset(box, dx, dy));
      return { dx: clamped.x - box.x, dy: clamped.y - box.y, blockedX: false, blockedY: false };
    }

    let current = box;
    let movedX = 0;
    let movedY = 0;
    let blockedX = false;
    let blockedY = false;

    if (dx !== 0) {
      const step = this.sweepAxis(current, dx, 0, limit);
      movedX += step;
      current = offset(current, step, 0);
      if (step !== dx) {
        blockedX = true;
        if (dy === 0) {
          const nudge = this.tryNudge(current, dx - step, 'x', limit);
          if (nudge) {
            movedY += nudge.y;
            movedX += nudge.x;
            current = offset(current, nudge.x, nudge.y);
          }
        }
      }
    }

    if (dy !== 0) {
      const step = this.sweepAxis(current, 0, dy, limit);
      movedY += step;
      current = offset(current, 0, step);
      if (step !== dy) {
        blockedY = true;
        if (dx === 0) {
          const nudge = this.tryNudge(current, dy - step, 'y', limit);
          if (nudge) {
            movedX += nudge.x;
            movedY += nudge.y;
            current = offset(current, nudge.x, nudge.y);
          }
        }
      }
    }

    return { dx: movedX, dy: movedY, blockedX, blockedY };
  }

  /** Largest portion of the axis-aligned step that stays free. */
  private sweepAxis(box: Rect, dx: number, dy: number, limit?: Rect | null): number {
    const amount = dx !== 0 ? dx : dy;
    if (!this.isBlocked(offset(box, dx, dy), limit)) return amount;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 10; i++) {
      const mid = (lo + hi) / 2;
      if (this.isBlocked(offset(box, dx * mid, dy * mid), limit)) hi = mid;
      else lo = mid;
    }
    // Snap tiny residues to zero so we rest flush against the obstacle.
    const moved = amount * lo;
    return Math.abs(moved) < 1e-4 ? 0 : moved;
  }

  /**
   * When blocked head-on, check whether shifting a few pixels sideways would
   * clear the obstacle; if so, slide toward that gap.
   */
  private tryNudge(box: Rect, remaining: number, axis: 'x' | 'y', limit?: Rect | null): Vec2 | null {
    const speed = Math.abs(remaining);
    const dir = Math.sign(remaining);
    for (let n = 1; n <= this.cornerNudge; n++) {
      for (const side of [-1, 1]) {
        const s = n * side;
        const shifted = axis === 'x' ? offset(box, 0, s) : offset(box, s, 0);
        if (this.isBlocked(shifted, limit)) continue;
        const ahead = axis === 'x' ? offset(shifted, dir, 0) : offset(shifted, 0, dir);
        if (this.isBlocked(ahead, limit)) continue;
        const slide = Math.min(speed, n) * side;
        const candidate = axis === 'x' ? { x: 0, y: slide } : { x: slide, y: 0 };
        if (this.isBlocked(offset(box, candidate.x, candidate.y), limit)) continue;
        return candidate;
      }
    }
    return null;
  }

  private clampToBounds(r: Rect): Rect {
    const b = this.bounds;
    return {
      x: Math.min(Math.max(r.x, b.x), b.x + b.w - r.w),
      y: Math.min(Math.max(r.y, b.y), b.y + b.h - r.h),
      w: r.w,
      h: r.h,
    };
  }

  private forCells(r: Rect, fn: (key: number) => void): void {
    const cs = this.cellSize;
    const x0 = Math.floor(r.x / cs);
    const y0 = Math.floor(r.y / cs);
    const x1 = Math.floor((r.x + r.w) / cs);
    const y1 = Math.floor((r.y + r.h) / cs);
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) fn(cy * 65536 + cx);
  }
}
