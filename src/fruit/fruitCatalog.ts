// Fruit kinds, which trees bear them, where the fruit hangs and the tuning
// values for shaking, dropping, collecting and regrowing.

import type { Vec2 } from '../collision/geometry.ts';
import { type ObjectKind, objectDef } from '../world/objectCatalog.ts';

export type FruitKind = 'apple' | 'orange' | 'pear' | 'cherry' | 'peach';
export const FRUIT_KINDS: readonly FruitKind[] = ['apple', 'orange', 'pear', 'cherry', 'peach'];

export const FRUIT_TREES: Partial<Record<ObjectKind, FruitKind>> = {
  tree_apple: 'apple',
  tree_orange: 'orange',
  tree_pear: 'pear',
  tree_cherry: 'cherry',
  tree_peach: 'peach',
  solo_peach: 'peach',
  tree3_apple: 'apple',
  tree3_orange: 'orange',
  tree3_pear: 'pear',
  tree3_cherry: 'cherry',
  tree3_peach: 'peach',
  tree4_apple: 'apple',
  tree4_orange: 'orange',
  tree4_pear: 'pear',
  tree4_cherry: 'cherry',
  tree4_peach: 'peach',
  great_apple: 'apple',
  great_orange: 'orange',
  great_pear: 'pear',
  great_cherry: 'cherry',
  great_peach: 'peach',
  duo_orange: 'orange',
  duo_peach: 'peach',
  triple_orange: 'orange',
  triple_peach: 'peach',
};

/** How many foxes it takes to shake a tree. */
export type Hands = 1 | 2 | 3;

export function treeHands(kind: ObjectKind): Hands {
  if (kind.startsWith('triple_')) return 3;
  return kind.startsWith('great_') || kind.startsWith('duo_') ? 2 : 1;
}

/** Great trees bear far more, but only give way to two or three foxes, each in their own place. */
export function isGreatTree(kind: ObjectKind): boolean {
  return treeHands(kind) > 1;
}

/** Ordinary trees that are only there when the great trees aren't. */
export function isSoloTree(kind: ObjectKind): boolean {
  return kind.startsWith('solo_');
}

/** Trees that are only on the map with some numbers of foxes, by their collision tag. */
export const TREES_BY_FOXES = {
  solotree: (foxes: number) => foxes === 1,
  greattree: (foxes: number) => foxes >= 2,
  duotree: (foxes: number) => foxes === 2,
  tripletree: (foxes: number) => foxes >= 3,
  tree3: (foxes: number) => foxes >= 3,
  tree4: (foxes: number) => foxes >= 4,
} as const;

/** Is this fruit tree on the map in a round with this many foxes? */
export function treeIsThere(kind: ObjectKind, foxes: number): boolean {
  const { tag } = objectDef(kind);
  return tag in TREES_BY_FOXES ? TREES_BY_FOXES[tag as keyof typeof TREES_BY_FOXES](foxes) : true;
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

// And for triple trees (100x108): fifteen.
const TRIPLE_SPOTS: readonly [number, number][] = [
  [28, 18], [50, 12], [72, 18], [15, 34], [36, 31], [50, 27], [64, 31], [85, 34], [27, 46], [50, 43], [73, 46], [14, 55], [39, 59], [61, 59], [86, 55],
];
const TRIPLE_ANCHOR = { x: 50, y: 103 };

/** Places on a tree where fruit can hang: the most it can hold. */
export const FRUIT_PER_TREE = SPOTS.length;
export const FRUIT_PER_GREAT_TREE = GREAT_SPOTS.length;
export const FRUIT_PER_TRIPLE_TREE = TRIPLE_SPOTS.length;

/** Hanging-fruit positions relative to the tree's ground anchor. */
export function fruitSpots(hands: Hands = 1): Vec2[] {
  const anchor = { 1: TREE_ANCHOR, 2: GREAT_ANCHOR, 3: TRIPLE_ANCHOR }[hands];
  return { 1: SPOTS, 2: GREAT_SPOTS, 3: TRIPLE_SPOTS }[hands].map(([x, y]) => ({ x: x - anchor.x, y: y - anchor.y }));
}

/** How many fruit a tree bears in a round, and how likely that is (adds up to 1). */
export const FRUIT_COUNT_ODDS: readonly { count: number; chance: number }[] = [
  { count: 3, chance: 0.6 }, // common
  { count: 4, chance: 0.3 }, // uncommon
  { count: 5, chance: 0.1 }, // rare
];

/** Extra fruit on trees that take more foxes, with the same odds: 8 to 10 altogether for two, 13 to 15 for three. */
export const EXTRA_FRUIT: Record<Hands, number> = { 1: 0, 2: 5, 3: 10 };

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
  /** A fox can pick up ground fruit within this distance (px) of its feet. Generous, so a near miss doesn't drop fruit instead. */
  pickupRadius: 16,
  /** Falling fruit avoids landing this close (px) to any character. Much more would push it all to the far side of the tree. */
  landingClearance: 14,
  /** Ground fruit lands this far (px) from the trunk. */
  landingMin: 14,
  landingMax: 38,
  greatLandingMin: 20,
  greatLandingMax: 54,
  /** Seconds a falling fruit takes to reach the ground. */
  fallTime: 0.42,
  /** Safety cap on fruit lying on the ground at once. */
  maxGroundFruit: 300,
} as const;
