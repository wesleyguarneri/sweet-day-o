// Where a fox stands to shake a tree: pressed against the left or right of
// the trunk. Great trees need one fox on each side, and triple trees one in
// front as well.

import type { Hands } from './fruitCatalog.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { clearLine } from '../collision/sweep.ts';

/** -1 = left of the trunk, 1 = right, 0 = in front (triple trees only). */
export type Side = -1 | 0 | 1;

export interface Trunk {
  /** Tree's ground anchor. */
  readonly x: number;
  readonly y: number;
  readonly trunk: Vec2;
  /** Half the width of the solid trunk (px). */
  readonly halfWidth: number;
  /** Foxes needed (see treeHands). */
  readonly hands: Hands;
}

/** Roughly in front of or behind the trunk (px): a fox here may go to either side. */
const MIDDLE = 8;

export function sideOf(tree: Trunk, p: Vec2): Side {
  if (tree.hands === 3 && Math.abs(p.x - tree.trunk.x) < MIDDLE && p.y > tree.y) return 0;
  return p.x < tree.trunk.x ? -1 : 1;
}

/** Feet position with the paws on the bark; a pixel lower than the tree, so the fox is drawn in front. */
export function sideSpot(tree: Trunk, side: Side): Vec2 {
  if (side === 0) return { x: tree.trunk.x, y: tree.y + 7 };
  return { x: tree.trunk.x + side * (tree.halfWidth + 6), y: tree.y + 1 };
}

/**
 * The side a fox at `p` would shake from: its own side, or the other one if
 * it stands in the middle and its own is taken. At a triple tree, the nearest
 * free place it can walk to. Null if there is none.
 */
export function pickSide(world: CollisionWorld, box: Rect, tree: Trunk, p: Vec2, taken: (side: Side) => boolean = () => false): Side | null {
  const near = sideOf(tree, p);
  const distance = (s: Side) => Math.hypot(sideSpot(tree, s).x - p.x, sideSpot(tree, s).y - p.y);
  let sides: Side[] = Math.abs(p.x - tree.trunk.x) < MIDDLE ? [near, near === 1 ? -1 : 1] : [near];
  if (tree.hands === 3) sides = ([-1, 0, 1] as Side[]).sort((a, b) => distance(a) - distance(b));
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
