// Fruit kinds, which trees bear them, where the fruit hangs and the tuning
// values for shaking, dropping, collecting and regrowing.

import type { Vec2 } from '../collision/geometry.ts';
import type { ObjectKind } from '../world/objectCatalog.ts';

export type FruitKind = 'apple' | 'orange' | 'pear' | 'cherry' | 'peach';
export const FRUIT_KINDS: readonly FruitKind[] = ['apple', 'orange', 'pear', 'cherry', 'peach'];

export const FRUIT_TREES: Partial<Record<ObjectKind, FruitKind>> = {
  tree_apple: 'apple',
  tree_orange: 'orange',
  tree_pear: 'pear',
  tree_cherry: 'cherry',
  tree_peach: 'peach',
};

export function fruitOfTree(kind: ObjectKind): FruitKind | null {
  return FRUIT_TREES[kind] ?? null;
}

export function fruitFrame(kind: FruitKind): string {
  return `fruit_${kind}`;
}

/** Fruit sprites are 8x8; the hanging "spot" is at sprite pixel (2, 3). */
export const FRUIT_SPRITE = { w: 8, h: 8, spotX: 2, spotY: 3, groundY: 7 } as const;

// Fruit spots in tree-sprite pixels (mirror of tools/pixel/objects.mjs) and
// the tree sprite's anchor, used to convert them to offsets from the anchor.
const SPOTS: readonly [number, number][] = [
  [6, 15], [12, 18], [20, 11], [24, 17], [11, 9], [17, 21], [18, 5], [26, 11],
];
const TREE_ANCHOR = { x: 16, y: 37 };

/** Hanging-fruit positions relative to the tree's ground anchor. */
export function fruitSpots(kind: FruitKind): Vec2[] {
  return SPOTS.filter((_, i) => kind !== 'cherry' || i % 2 === 0).map(([x, y]) => ({
    x: x - TREE_ANCHOR.x,
    y: y - TREE_ANCHOR.y,
  }));
}

export const FRUIT_TUNING = {
  /** Fruit that falls per shake (fewer if the tree has less). */
  dropsPerShake: 2,
  /** Seconds before the same tree can be shaken again. */
  shakeCooldown: 0.6,
  /** Max distance (px) from a player's feet to a trunk centre to shake it. */
  shakeReach: 22,
  /** Seconds for an empty spot to grow a new fruit. */
  regrowMin: 12,
  regrowMax: 20,
  /** A player collects ground fruit within this distance (px) of their feet. */
  pickupRadius: 10,
  /** Fruit avoids landing this close (px) to any character (pickupRadius + 4). */
  landingClearance: 14,
  /** Ground fruit lands this far (px) from the trunk. */
  landingMin: 12,
  landingMax: 28,
  /** Seconds a falling fruit takes to reach the ground. */
  fallTime: 0.42,
  /** Safety cap on fruit lying on the ground at once. */
  maxGroundFruit: 80,
} as const;
