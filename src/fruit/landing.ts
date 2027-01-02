// Where shaken fruit lands. A landing point is only accepted if a character
// could actually stand on it (their hitbox fits there), so every dropped fruit
// can be collected.

import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { FRUIT_TUNING } from './fruitCatalog.ts';
import type { RandomFn } from './FruitTreeState.ts';

/** A range of directions from the trunk (radians; y grows downward). */
export interface Arc {
  readonly from: number;
  readonly to: number;
}

/** From 10° above the horizontal on the right, round the front, to 10° above the horizontal on the left. */
const FRONT: Arc = { from: -0.17, to: Math.PI + 0.17 };

/**
 * Landing points for everything that falls off one tree, spread evenly: the
 * ground around the trunk is cut into equal slices, one per fruit. Only if
 * there is no room in a slice does its fruit land somewhere else. On crowded
 * ground fruit may end up on top of other fruit. May return fewer than `count`.
 */
export function landingSpots(
  world: CollisionWorld,
  standBox: Rect,
  trunk: Vec2,
  count: number,
  random: RandomFn,
  taken: readonly Vec2[],
  avoid: readonly Vec2[],
  min: number,
  max: number,
): Vec2[] {
  const spots: Vec2[] = [];
  const slice = (FRONT.to - FRONT.from) / Math.max(1, count);
  const find = (occupied: readonly Vec2[], arc: Arc) =>
    findLandingSpot(world, standBox, trunk.x, trunk.y, random, occupied, avoid, FRUIT_TUNING.landingClearance, 60, min, max, arc);
  for (let k = 0; k < count; k++) {
    const occupied = [...taken, ...spots];
    const own = { from: FRONT.from + k * slice, to: FRONT.from + (k + 1) * slice };
    const spot = find(occupied, own) ?? find(occupied, FRONT) ?? find([], FRONT);
    if (spot) spots.push(spot);
  }
  return spots;
}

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
  arc: Arc = FRONT,
): Vec2 | null {
  let fallback: Vec2 | null = null;
  for (let i = 0; i < attempts; i++) {
    const angle = arc.from + random() * (arc.to - arc.from);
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
