// Catalogue of every environment object: which atlas frame it uses, where its
// ground anchor sits inside the sprite, how it is layered and which parts of
// it are solid. Hitboxes cover only the part of an object that touches the
// ground (a trunk, a wall's footprint) so characters can walk *behind*
// canopies and roofs.
//
// All rectangles are in pixels relative to the anchor (anchor = 0,0; up = -y).
// Sprite sizes/anchors mirror tools/pixel/objects.mjs.

import type { Rect } from '../collision/geometry.ts';
import type { SolidTag } from '../collision/CollisionWorld.ts';

export type ObjectLayer = 'ysort' | 'decal';

export interface ObjectDef {
  frame: string;
  /** Sprite size in px. */
  w: number;
  h: number;
  /** Anchor pixel inside the sprite (ground contact point). */
  ax: number;
  ay: number;
  layer: ObjectLayer;
  colliders: Rect[];
  tag: SolidTag;
  /** Optional looping animation through atlas frames. */
  animation?: { frames: string[]; frameRate: number };
  /** Optional animated overlay attached to the object (e.g. windmill sails). */
  attachment?: { frames: string[]; frameRate: number; dx: number; dy: number; w: number; h: number };
}

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

function def(
  frame: string,
  w: number,
  h: number,
  ax: number,
  ay: number,
  tag: SolidTag,
  colliders: Rect[] = [],
  layer: ObjectLayer = 'ysort',
): ObjectDef {
  return { frame, w, h, ax, ay, layer, colliders, tag };
}

const FRUIT_TREE_BOX = [r(-7, -6, 14, 7)];
const GREAT_TREE_BOX = [r(-9, -7, 18, 8)];
const TRIPLE_TREE_BOX = [r(-11, -8, 22, 9)];
const SMALL_PROP_BOX = [r(-6, -6, 12, 6)];

/** Fence collider from its connection mask (N=1, E=2, S=4, W=8). Anchor = tile bottom-centre - 1px. */
function fenceColliders(mask: number): Rect[] {
  const boxes = [r(-3, -6, 6, 6)];
  if (mask & 2) boxes.push(r(0, -6, 8, 4));
  if (mask & 8) boxes.push(r(-8, -6, 8, 4));
  if (mask & 1) boxes.push(r(-2, -15, 4, 10));
  if (mask & 4) boxes.push(r(-2, -6, 4, 7));
  return boxes;
}

const FENCES = Object.fromEntries(
  Array.from({ length: 16 }, (_, m) => [`fence_${m}`, def(`fence_${m}`, 16, 16, 8, 15, 'fence', fenceColliders(m))]),
);

/** Hedge blocks fill their tile; a little of the back edge can be walked behind. */
const HEDGES = Object.fromEntries(
  Array.from({ length: 16 }, (_, m) => [
    `hedge_${m}`,
    def(`hedge_${m}`, 16, 24, 8, 23, 'hedge', m & 1 ? [r(-8, -15, 16, 16)] : [r(-8, -11, 16, 12)]),
  ]),
);

export const OBJECTS = {
  // Fruit trees (48x56). Only the trunk is solid.
  tree_apple: def('tree_apple', 48, 56, 24, 52, 'tree', FRUIT_TREE_BOX),
  tree_orange: def('tree_orange', 48, 56, 24, 52, 'tree', FRUIT_TREE_BOX),
  tree_pear: def('tree_pear', 48, 56, 24, 52, 'tree', FRUIT_TREE_BOX),
  tree_cherry: def('tree_cherry', 48, 56, 24, 52, 'tree', FRUIT_TREE_BOX),
  tree_peach: def('tree_peach', 48, 56, 24, 52, 'tree', FRUIT_TREE_BOX),
  // An ordinary tree that stands in for a great one in solo games.
  solo_peach: def('tree_peach', 48, 56, 24, 52, 'solotree', FRUIT_TREE_BOX),
  // Ordinary trees that join in when there are at least three or four foxes.
  tree3_apple: def('tree_apple', 48, 56, 24, 52, 'tree3', FRUIT_TREE_BOX),
  tree3_orange: def('tree_orange', 48, 56, 24, 52, 'tree3', FRUIT_TREE_BOX),
  tree3_pear: def('tree_pear', 48, 56, 24, 52, 'tree3', FRUIT_TREE_BOX),
  tree3_cherry: def('tree_cherry', 48, 56, 24, 52, 'tree3', FRUIT_TREE_BOX),
  tree3_peach: def('tree_peach', 48, 56, 24, 52, 'tree3', FRUIT_TREE_BOX),
  tree4_apple: def('tree_apple', 48, 56, 24, 52, 'tree4', FRUIT_TREE_BOX),
  tree4_orange: def('tree_orange', 48, 56, 24, 52, 'tree4', FRUIT_TREE_BOX),
  tree4_pear: def('tree_pear', 48, 56, 24, 52, 'tree4', FRUIT_TREE_BOX),
  tree4_cherry: def('tree_cherry', 48, 56, 24, 52, 'tree4', FRUIT_TREE_BOX),
  tree4_peach: def('tree_peach', 48, 56, 24, 52, 'tree4', FRUIT_TREE_BOX),
  // Great trees (80x88): two foxes have to shake them together.
  great_apple: def('great_apple', 80, 88, 40, 83, 'greattree', GREAT_TREE_BOX),
  great_orange: def('great_orange', 80, 88, 40, 83, 'greattree', GREAT_TREE_BOX),
  great_pear: def('great_pear', 80, 88, 40, 83, 'greattree', GREAT_TREE_BOX),
  great_cherry: def('great_cherry', 80, 88, 40, 83, 'greattree', GREAT_TREE_BOX),
  great_peach: def('great_peach', 80, 88, 40, 83, 'greattree', GREAT_TREE_BOX),
  // Great trees only for two foxes: with more, a triple tree (100x108) stands here, which takes three.
  duo_orange: def('great_orange', 80, 88, 40, 83, 'duotree', GREAT_TREE_BOX),
  duo_peach: def('great_peach', 80, 88, 40, 83, 'duotree', GREAT_TREE_BOX),
  triple_orange: def('triple_orange', 100, 108, 50, 103, 'tripletree', TRIPLE_TREE_BOX),
  triple_peach: def('triple_peach', 100, 108, 50, 103, 'tripletree', TRIPLE_TREE_BOX),
  tree_oak: def('tree_oak', 48, 56, 24, 52, 'tree', [r(-7, -6, 14, 7)]),
  tree_pine: def('tree_pine', 32, 48, 16, 45, 'tree', [r(-5, -5, 10, 6)]),
  tree_pine_b: def('tree_pine_b', 32, 48, 16, 45, 'tree', [r(-5, -5, 10, 6)]),

  tree_birch: def('tree_birch', 32, 48, 16, 45, 'tree', [r(-4, -5, 8, 6)]),

  bush: def('bush', 16, 16, 8, 14, 'plant', [r(-6, -6, 12, 7)]),
  bush_berry: def('bush_berry', 16, 16, 8, 14, 'plant', [r(-6, -6, 12, 7)]),
  bush_rose: def('bush_rose', 16, 16, 8, 14, 'plant', [r(-6, -6, 12, 7)]),
  bush_hydrangea: def('bush_hydrangea', 16, 16, 8, 14, 'plant', [r(-6, -6, 12, 7)]),
  bush_large: def('bush_large', 32, 20, 16, 18, 'plant', [r(-14, -8, 28, 9)]),

  rock_small: def('rock_small', 16, 12, 8, 10, 'rock', [r(-6, -5, 12, 6)]),
  rock_large: def('rock_large', 32, 24, 16, 21, 'rock', [r(-14, -10, 28, 11)]),
  rock_mossy: def('rock_mossy', 32, 24, 16, 21, 'rock', [r(-14, -10, 28, 11)]),
  stump: def('stump', 16, 16, 8, 13, 'tree', [r(-5, -6, 10, 7)]),
  log: def('log', 32, 16, 16, 13, 'tree', [r(-12, -7, 24, 7)]),

  // Decorative flora — no collision.
  pebbles: def('pebbles', 16, 16, 8, 14, 'plant', [], 'decal'),
  flowers_red: def('flowers_red', 16, 16, 8, 14, 'plant'),
  flowers_yellow: def('flowers_yellow', 16, 16, 8, 14, 'plant'),
  flowers_blue: def('flowers_blue', 16, 16, 8, 14, 'plant'),
  flowers_white: def('flowers_white', 16, 16, 8, 14, 'plant'),
  flowers_pink: def('flowers_pink', 16, 16, 8, 14, 'plant'),
  flowers_purple: def('flowers_purple', 16, 16, 8, 14, 'plant'),
  tulips: def('tulips', 16, 16, 8, 14, 'plant'),
  lavender: def('lavender', 16, 16, 8, 14, 'plant'),
  foxgloves: def('foxgloves', 16, 16, 8, 14, 'plant'),
  daisies: def('daisies', 16, 16, 8, 14, 'plant'),
  irises: def('irises', 16, 16, 8, 14, 'plant'),
  fern: def('fern', 16, 16, 8, 14, 'plant'),
  sunflower: def('sunflower', 16, 24, 8, 22, 'plant'),
  mushrooms: def('mushrooms', 16, 16, 8, 14, 'plant'),
  grass_tuft: def('grass_tuft', 16, 16, 8, 14, 'plant'),
  reeds: def('reeds', 16, 24, 8, 23, 'plant'),
  cabbage: def('cabbage', 16, 16, 8, 13, 'plant'),
  lilypad: def('lilypad', 16, 16, 8, 8, 'plant', [], 'decal'),
  lilypad_flower: def('lilypad_flower', 16, 16, 8, 8, 'plant', [], 'decal'),

  // Buildings & structures.
  cottage_red: def('cottage_red', 48, 48, 24, 45, 'building', [r(-20, -18, 40, 18)]),
  cottage_blue: def('cottage_blue', 48, 48, 24, 45, 'building', [r(-20, -18, 40, 18)]),
  cottage_green: def('cottage_green', 48, 48, 24, 45, 'building', [r(-20, -18, 40, 18)]),
  cottage_gold: def('cottage_gold', 48, 48, 24, 45, 'building', [r(-20, -18, 40, 18)]),
  barn: def('barn', 64, 64, 32, 61, 'building', [r(-28, -27, 56, 27)]),
  shed: def('shed', 32, 32, 16, 30, 'building', [r(-12, -13, 24, 13)]),
  windmill: {
    ...def('windmill', 40, 64, 20, 61, 'building', [r(-14, -15, 28, 15)]),
    attachment: {
      frames: ['windmill_blades_0', 'windmill_blades_1', 'windmill_blades_2', 'windmill_blades_3'],
      frameRate: 6,
      dx: 0,
      dy: -43,
      w: 48,
      h: 48,
    },
  },
  well: def('well', 32, 32, 16, 29, 'building', [r(-12, -11, 24, 11)]),
  market_stall: def('market_stall', 32, 32, 16, 30, 'building', [r(-14, -11, 28, 11)]),

  // Props.
  picket: def('picket', 16, 16, 8, 14, 'fence', [r(-8, -5, 16, 5)]),
  mailbox: def('mailbox', 16, 16, 8, 14, 'prop', [r(-2, -3, 4, 3)]),
  stepstones: def('stepstones', 16, 16, 8, 14, 'plant', [], 'decal'),
  haybale: def('haybale', 16, 16, 8, 14, 'prop', SMALL_PROP_BOX),
  crate: def('crate', 16, 16, 8, 14, 'prop', SMALL_PROP_BOX),
  barrel: def('barrel', 16, 16, 8, 14, 'prop', [r(-5, -5, 10, 5)]),
  beehive: def('beehive', 16, 16, 8, 14, 'prop', [r(-5, -5, 10, 5)]),
  signpost: def('signpost', 16, 16, 8, 15, 'prop', [r(-2, -3, 4, 3)]),
  lamppost: def('lamppost', 16, 32, 8, 30, 'prop', [r(-2, -3, 4, 3)]),
  bench: def('bench', 32, 16, 16, 14, 'prop', [r(-13, -8, 26, 7)]),
  scarecrow: def('scarecrow', 16, 32, 8, 30, 'prop', [r(-2, -3, 4, 3)]),
  fruit_basket: def('fruit_basket', 16, 16, 8, 14, 'prop', [r(-5, -5, 10, 5)]),
  pumpkin: def('pumpkin', 16, 16, 8, 14, 'prop', [r(-5, -5, 10, 5)]),

  // Dock over water: decal under characters; walkable area comes from the layout.
  dock: def('dock', 32, 16, 16, 0, 'prop', [], 'decal'),
  /** East-west bridge segment; anchored at its left end, halfway down. */
  bridge: def('bridge', 16, 32, 0, 16, 'prop', [], 'decal'),
  dock_post: def('dock_post', 16, 16, 8, 14, 'prop'),

  ...FENCES,
  ...HEDGES,
} satisfies Record<string, ObjectDef>;

export type ObjectKind = keyof typeof OBJECTS;

export function objectDef(kind: ObjectKind): ObjectDef {
  return OBJECTS[kind];
}

/** World-space colliders of an object placed at (x, y). */
export function worldColliders(kind: ObjectKind, x: number, y: number, flipX = false): Rect[] {
  return objectDef(kind).colliders.map((c) => ({
    x: flipX ? x - c.x - c.w : x + c.x,
    y: y + c.y,
    w: c.w,
    h: c.h,
  }));
}

export function hedgeKind(mask: number): ObjectKind {
  return `hedge_${mask & 15}` as ObjectKind;
}

export function fenceKind(mask: number): ObjectKind {
  return `fence_${mask & 15}` as ObjectKind;
}
