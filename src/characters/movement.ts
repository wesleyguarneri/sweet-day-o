// Pure movement maths shared by every character (player, future remote
// players and AI). No engine dependencies, so it is unit-testable in Node.

import type { Vec2 } from '../collision/geometry.ts';

export type Direction = 'down' | 'up' | 'left' | 'right';
export const DIRECTIONS: readonly Direction[] = ['down', 'up', 'left', 'right'];

/** Clamp an input vector to unit length so diagonals are not faster. */
export function normalizeIntent(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 0, y: 0 };
  if (len <= 1) return { x, y };
  return { x: x / len, y: y / len };
}

/**
 * Move `current` velocity toward `target` by at most `rate * dt` (vector
 * approach — keeps diagonal acceleration identical to straight acceleration).
 */
export function approach(current: Vec2, target: Vec2, rate: number, dt: number): Vec2 {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  const dist = Math.hypot(dx, dy);
  const maxStep = rate * dt;
  if (dist <= maxStep || dist < 1e-9) return { x: target.x, y: target.y };
  return { x: current.x + (dx / dist) * maxStep, y: current.y + (dy / dist) * maxStep };
}

/**
 * Pick the facing direction for a movement vector. While moving diagonally we
 * keep the current facing if it is one of the two components (no flicker);
 * otherwise the dominant axis wins, ties going to the horizontal.
 */
export function facingFor(x: number, y: number, current: Direction): Direction {
  const horizontal: Direction | null = x < -1e-6 ? 'left' : x > 1e-6 ? 'right' : null;
  const vertical: Direction | null = y < -1e-6 ? 'up' : y > 1e-6 ? 'down' : null;
  if (horizontal && vertical) {
    if (current === horizontal || current === vertical) return current;
    return Math.abs(y) > Math.abs(x) ? vertical : horizontal;
  }
  return horizontal ?? vertical ?? current;
}
