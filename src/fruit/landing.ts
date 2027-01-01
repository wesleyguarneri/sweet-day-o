// Where shaken fruit lands. A landing point is only accepted if a character
// could actually stand on it (their hitbox fits there), so every dropped fruit
// can be collected.

import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { FRUIT_TUNING } from './fruitCatalog.ts';
import type { RandomFn } from './FruitTreeState.ts';

/**
 * Pick a free landing point around a tree trunk (tree anchor at x, y).
 * Points are in front of or beside the trunk (never behind it), so falling
 * fruit is never hidden by the canopy. `taken` points are avoided so fruit
 * does not stack, and no fruit lands within `avoidRadius` of an `avoid`
 * point (characters), so it lies on the ground until someone walks to it —
 * unless no other spot is free. Returns null if no valid point was found.
 */
export function findLandingSpot(
  world: CollisionWorld,
  standBox: Rect,
  x: number,
  y: number,
  random: RandomFn,
  taken: readonly Vec2[] = [],
  avoid: readonly Vec2[] = [],
  avoidRadius = 0,
  attempts = 24,
  min: number = FRUIT_TUNING.landingMin,
  max: number = FRUIT_TUNING.landingMax,
): Vec2 | null {
  let fallback: Vec2 | null = null;
  for (let i = 0; i < attempts; i++) {
    // Angles from 10° above the horizontal on the right, round the front, to
    // 10° above the horizontal on the left (y grows downward).
    const angle = -0.17 + random() * (Math.PI + 0.34);
    const dist = min + random() * (max - min);
    const px = Math.round(x + Math.cos(angle) * dist);
    const py = Math.round(y + Math.sin(angle) * dist * 0.75);
    const box = { x: px + standBox.x, y: py + standBox.y, w: standBox.w, h: standBox.h };
    if (world.isBlocked(box)) continue;
    if (taken.some((t) => Math.abs(t.x - px) < 9 && Math.abs(t.y - py) < 6)) continue;
    if (avoid.some((a) => Math.hypot(a.x - px, a.y - py) < avoidRadius)) {
      fallback ??= { x: px, y: py };
      continue;
    }
    return { x: px, y: py };
  }
  return fallback;
}
