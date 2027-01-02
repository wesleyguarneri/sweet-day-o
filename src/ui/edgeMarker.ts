// Pointing at something outside the camera's view: where on the edge of the
// screen to put a marker, and which way its arrow points.

import type { Rect, Vec2 } from '../collision/geometry.ts';

/** Space (px) to keep clear along each edge, for the panels and touch controls. */
export interface Insets {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface EdgeMarker {
  readonly x: number;
  readonly y: number;
  /** One of eight directions, each -1, 0 or 1. */
  readonly dx: number;
  readonly dy: number;
}

/** Null if `p` is in view. Otherwise the point where the line from the middle of the free area towards `p` leaves that area. */
export function edgeMarker(view: Rect, insets: Insets, p: Vec2): EdgeMarker | null {
  if (p.x >= view.x && p.x <= view.x + view.w && p.y >= view.y && p.y <= view.y + view.h) return null;
  const halfW = Math.max(1, (view.w - insets.left - insets.right) / 2);
  const halfH = Math.max(1, (view.h - insets.top - insets.bottom) / 2);
  const cx = view.x + insets.left + halfW;
  const cy = view.y + insets.top + halfH;
  const toX = p.x - cx;
  const toY = p.y - cy;
  const t = Math.min(1, halfW / Math.abs(toX || 1e-9), halfH / Math.abs(toY || 1e-9));
  const eighth = Math.round(Math.atan2(toY, toX) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: cx + toX * t, y: cy + toY * t, dx: Math.round(Math.cos(eighth)), dy: Math.round(Math.sin(eighth)) };
}
