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
  solo_peach: 'peach',
  great_apple: 'apple',
  great_orange: 'orange',
  great_pear: 'pear',
  great_cherry: 'cherry',
  great_peach: 'peach',
};

/** Great trees bear far more, but only give way to two foxes, one on each side. */
export function isGreatTree(kind: ObjectKind): boolean {
  return kind.startsWith('great_');
}

/** Ordinary trees that are only there when the great trees aren't. */
export function isSoloTree(kind: ObjectKind): boolean {
  return kind.startsWith('solo_');
}

export function fruitOfTree(kind: ObjectKind): FruitKind | null {
  return FRUIT_TREES[kind] ?? null;
}

export function fruitFrame(kind: FruitKind): string {
  return `fruit_${kind}`;
}

/** Fruit sprites are 12x12; the centre hangs on the tree's spot, and groundY is the bottom row. */
export const FRUIT_SPRITE = { w: 12, h: 12, spotX: 6, spotY: 6, groundY: 11 } as const;

// Where fruit hangs, in tree-sprite pixels (48x56): five spots, spread over
// the canopy. Converted to offsets from the tree sprite's anchor.
const SPOTS: readonly [number, number][] = [[13, 12], [34, 11], [24, 20], [11, 27], [36, 27]];
const TREE_ANCHOR = { x: 24, y: 52 };

// The same for great trees (80x88): ten spots.
const GREAT_SPOTS: readonly [number, number][] = [[22, 15], [40, 11], [58, 15], [12, 29], [31, 25], [49, 25], [68, 29], [21, 43], [40, 39], [59, 43]];
const GREAT_ANCHOR = { x: 40, y: 83 };

/** Places on a tree where fruit can hang: the most it can hold. */
export const FRUIT_PER_TREE = SPOTS.length;
export const FRUIT_PER_GREAT_TREE = GREAT_SPOTS.length;

/** Hanging-fruit positions relative to the tree's ground anchor. */
export function fruitSpots(great = false): Vec2[] {
  const anchor = great ? GREAT_ANCHOR : TREE_ANCHOR;
  return (great ? GREAT_SPOTS : SPOTS).map(([x, y]) => ({ x: x - anchor.x, y: y - anchor.y }));
}

/** How many fruit a tree bears in a round, and how likely that is (adds up to 1). */
export const FRUIT_COUNT_ODDS: readonly { count: number; chance: number }[] = [
  { count: 3, chance: 0.6 }, // common
  { count: 4, chance: 0.3 }, // uncommon
  { count: 5, chance: 0.1 }, // rare
];

/** Extra fruit on a great tree: 8 to 10 altogether, with the same odds. */
export const GREAT_TREE_EXTRA = 5;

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
  /** Seconds before the same tree can be shaken again. */
  shakeCooldown: 0.6,
  /** Max distance (px) from a player's feet to a trunk centre to shake it. */
  shakeReach: 26,
  /** The same for great trees, whose trunks are thicker. */
  greatShakeReach: 32,
  /** Seconds for an empty spot to grow a new fruit. */
  regrowSeconds: 30,
  /** A fox can pick up ground fruit within this distance (px) of its feet. */
  pickupRadius: 10,
  /** Fruit avoids landing this close (px) to any character (pickupRadius + 4). */
  landingClearance: 14,
  /** Ground fruit lands this far (px) from the trunk. */
  landingMin: 14,
  landingMax: 32,
  greatLandingMin: 20,
  greatLandingMax: 54,
  /** Seconds a falling fruit takes to reach the ground. */
  fallTime: 0.42,
  /** Safety cap on fruit lying on the ground at once. */
  maxGroundFruit: 300,
} as const;
