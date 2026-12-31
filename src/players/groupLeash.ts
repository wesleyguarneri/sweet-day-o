// Keeps a group of local players close enough to share one screen.
//
// Each player may only stand where the whole group would still fit inside
// `spread` (width x height, in world px). The allowed area for one player is
// derived from the positions of everyone else, so it never depends on where
// the camera happens to be this frame.

import type { Rect, Vec2 } from '../collision/geometry.ts';

export interface Spread {
  w: number;
  h: number;
}

/**
 * Rectangle the player may occupy given the other players' positions, or
 * null when there is nobody else (no restriction).
 */
export function leashRect(others: readonly Vec2[], spread: Spread): Rect | null {
  if (others.length === 0) return null;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const o of others) {
    minX = Math.min(minX, o.x);
    maxX = Math.max(maxX, o.x);
    minY = Math.min(minY, o.y);
    maxY = Math.max(maxY, o.y);
  }
  const x0 = maxX - spread.w;
  const x1 = minX + spread.w;
  const y0 = maxY - spread.h;
  const y1 = minY + spread.h;
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

/**
 * Limit a 1-D move so position p stays within [lo, hi]. If p is already
 * outside (e.g. after the window shrank), only moves back toward the range
 * are allowed, and never past its far side.
 */
export function clipAxis(p: number, d: number, lo: number, hi: number): number {
  if (p < lo) return d > 0 ? Math.min(d, hi - p) : 0;
  if (p > hi) return d < 0 ? Math.max(d, lo - p) : 0;
  return Math.min(Math.max(p + d, lo), hi) - p;
}

/** Clip a 2-D move of point (x, y) to a leash rectangle. */
export function clipToLeash(x: number, y: number, dx: number, dy: number, leash: Rect | null): Vec2 {
  if (!leash) return { x: dx, y: dy };
  return {
    x: clipAxis(x, dx, leash.x, leash.x + leash.w),
    y: clipAxis(y, dy, leash.y, leash.y + leash.h),
  };
}
