// Pure movement maths shared by every character (player, future remote
// players and AI). No engine dependencies, so it is unit-testable in Node.

import type { Vec2 } from '../collision/geometry.ts';

export type Direction = 'down' | 'up' | 'left' | 'right' | 'down-left' | 'down-right' | 'up-left' | 'up-right';
/** The order is also how facings are numbered in online messages (online/gameProtocol.ts). */
export const DIRECTIONS: readonly Direction[] = ['down', 'up', 'left', 'right', 'down-left', 'down-right', 'up-left', 'up-right'];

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

/** Direction of each facing, clockwise from the right in steps of 45° (y grows downward). */
const AROUND: readonly Direction[] = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
const EIGHTH = Math.PI / 4;
/** Keep the current facing while moving within this angle of it: a bit over half a step, so it never flickers. */
const KEEP_ANGLE = EIGHTH * 0.65;

/** Pick the facing direction for a movement vector: the nearest of the eight. */
export function facingFor(x: number, y: number, current: Direction): Direction {
  if (Math.hypot(x, y) < 1e-6) return current;
  const angle = Math.atan2(y, x);
  const off = Math.abs(angle - AROUND.indexOf(current) * EIGHTH) % (2 * Math.PI);
  if (Math.min(off, 2 * Math.PI - off) <= KEEP_ANGLE) return current;
  return AROUND[(Math.round(angle / EIGHTH) + 8) % 8];
}

/** Is `facing` one of the two straight directions a diagonal is made of? */
export function isPartOf(facing: Direction, diagonal: Direction): boolean {
  return diagonal.includes('-') && diagonal !== facing && diagonal.split('-').includes(facing);
}
