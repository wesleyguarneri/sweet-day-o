// Where a fox stands to shake a tree: pressed against the left or right of
// the trunk. Great trees need one fox on each side.

import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { clearLine } from '../collision/sweep.ts';

/** -1 = left of the trunk, 1 = right. */
export type Side = -1 | 1;

export interface Trunk {
  /** Tree's ground anchor. */
  readonly x: number;
  readonly y: number;
  readonly trunk: Vec2;
  /** Half the width of the solid trunk (px). */
  readonly halfWidth: number;
}

/** Roughly in front of or behind the trunk (px): a fox here may go to either side. */
const MIDDLE = 8;

export function sideOf(tree: Trunk, p: Vec2): Side {
  return p.x < tree.trunk.x ? -1 : 1;
}

/** Feet position with the paws on the bark; a pixel lower than the tree, so the fox is drawn in front. */
export function sideSpot(tree: Trunk, side: Side): Vec2 {
  return { x: tree.trunk.x + side * (tree.halfWidth + 6), y: tree.y + 1 };
}

/**
 * The side a fox at `p` would shake from: its own side, or the other one if
 * it stands in the middle and its own is taken. Null if neither is possible.
 */
export function pickSide(world: CollisionWorld, box: Rect, tree: Trunk, p: Vec2, taken: (side: Side) => boolean = () => false): Side | null {
  const near = sideOf(tree, p);
  const sides: Side[] = Math.abs(p.x - tree.trunk.x) < MIDDLE ? [near, near === 1 ? -1 : 1] : [near];
  return sides.find((s) => !taken(s) && canStep(world, box, p, sideSpot(tree, s))) ?? null;
}

/** Can a fox get from `p` to `to` without passing through anything (straight, or round one corner)? */
function canStep(world: CollisionWorld, box: Rect, p: Vec2, to: Vec2): boolean {
  const routes: Vec2[][] = [[to], [{ x: to.x, y: p.y }, to], [{ x: p.x, y: to.y }, to]];
  return routes.some((route) => {
    let at = p;
    return route.every((next) => {
      const ok = clearLine(world, box, at, next);
      at = next;
      return ok;
    });
  });
}
