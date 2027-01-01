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

/** Fruit sprites are 12x12; the centre hangs on the tree's spot, and groundY is the bottom row. */
export const FRUIT_SPRITE = { w: 12, h: 12, spotX: 6, spotY: 6, groundY: 11 } as const;

// Where fruit hangs, in tree-sprite pixels (32x40): five spots, spaced so the
// fruit barely touches. Converted to offsets from the tree sprite's anchor.
const SPOTS: readonly [number, number][] = [[8, 8], [23, 7], [16, 14], [7, 20], [25, 19]];
const TREE_ANCHOR = { x: 16, y: 37 };

/** Places on a tree where fruit can hang: the most it can hold. */
export const FRUIT_PER_TREE = SPOTS.length;

/** Hanging-fruit positions relative to the tree's ground anchor. */
export function fruitSpots(): Vec2[] {
  return SPOTS.map(([x, y]) => ({ x: x - TREE_ANCHOR.x, y: y - TREE_ANCHOR.y }));
}

/** How many fruit a tree bears in a round, and how likely that is (adds up to 1). */
export const FRUIT_COUNT_ODDS: readonly { count: number; chance: number }[] = [
  { count: 3, chance: 0.6 }, // common
  { count: 4, chance: 0.3 }, // uncommon
  { count: 5, chance: 0.1 }, // rare
];

/** Pick a fruit count from a random number in [0, 1). */
export function rollFruitCount(roll: number): number {
  let left = roll;
  for (const { count, chance } of FRUIT_COUNT_ODDS) {
    left -= chance;
    if (left < 0) return count;
  }
  return FRUIT_COUNT_ODDS[0].count; // rounding only
}

export const FRUIT_TUNING = {
  /** Fruit that falls per shake (fewer if the tree has less). */
  dropsPerShake: 2,
  /** Seconds before the same tree can be shaken again. */
  shakeCooldown: 0.6,
  /** Max distance (px) from a player's feet to a trunk centre to shake it. */
  shakeReach: 22,
  /** Seconds for an empty spot to grow a new fruit. */
  regrowSeconds: 60,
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
