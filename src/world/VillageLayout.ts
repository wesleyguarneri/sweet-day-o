// "Sweet Day Village" — drawn after the map sketch: a big round start in the
// middle, paths leading off it, neighbourhoods, woods with winding trails,
// three ponds (one with an island), hedge walls, a small hedge maze and two
// fenced yards.
//
// Positions are in tiles, read straight off the sketch.

import { TILE_SIZE } from '../config/gameConfig.ts';
import { MapBuilder } from './MapBuilder.ts';
import type { MapData } from './MapData.ts';
import type { ObjectKind } from './objectCatalog.ts';
import { hash2 } from './rng.ts';
import { TerrainField } from './TerrainField.ts';
import { grassTile, meadowTile } from './tileset.ts';

const W = 112;
const H = 72;
const START = { x: 57, y: 35.5 };

type Point = [number, number];

/** Stops of the start menu's camera tour (tiles). */
export const VILLAGE_TOUR: readonly Point[] = [
  [57, 35], [66, 16], [82, 15], [100, 12], [96, 27], [98, 52], [80, 58], [62, 56], [44, 54], [20, 54], [12, 38], [22, 24], [38, 12],
];

export function buildVillageMap(): MapData {
  const b = new MapBuilder(W, H, TILE_SIZE, 0x5eed_da71);
  defineRegions(b);
  paintTerrain(b);
  placeBridges(b);
  placeHedges(b);
  placeFences(b);
  placeFruitTrees(b);
  placeHomes(b);
  dressStart(b);
  plantWoods(b);
  placeForestEdge(b);
  dressPonds(b);
  placeSpawns(b);
  scatterFlora(b);
  paintGrass(b);
  return b.finish('village', 'Sweet Day Village');
}

function defineRegions(b: MapBuilder): void {
  b.region('start', 'Start', 'clearing', 45, 26, 69, 45);
  b.region('north', 'North Homes', 'village', 30, 4, 53, 18);
  b.region('maze', 'Hedge Maze', 'orchard', 73, 10, 90, 22);
  b.region('island', 'Island Pond', 'pond', 90, 4, 110, 17);
  b.region('west', 'West Side', 'village', 3, 4, 30, 38);
  b.region('pond', 'Big Pond', 'pond', 3, 39, 46, 69);
  b.region('south', 'South Copse', 'woodland', 52, 46, 71, 69);
  b.region('corner', 'Corner Homes', 'village', 71, 50, 90, 69);
  b.region('east', 'East Copse', 'woodland', 91, 28, 109, 49);
  b.region('yard', 'Fenced Yard', 'orchard', 92, 50, 108, 69);
}

/** Side lanes between rows of homes. */
const LANES: Point[][] = [
  [[13, 20.6], [5.2, 20.6]],
  [[42.8, 63.1], [29.5, 63.1]],
];

/** Trails that wind through the woods. */
const TRAILS: Point[][] = [
  // north-west: branch road → top-left fruit tree, and out towards the north homes
  [[18.5, 16], [19, 12.6], [16, 10.2], [12.5, 11.8], [9.5, 10.6], [6.8, 11]],
  [[16, 10.2], [18.5, 7.2], [22.5, 7.6], [26, 10.5]],
  // south: start → fruit tree → south road, with a way out to the east
  [[61, 42], [62.5, 46.5], [59, 49.6], [56, 53], [58.5, 57], [62.5, 59.6], [64.4, 61.9]],
  [[59, 49.6], [64, 51.4], [68, 50], [72, 47.5]],
  [[64, 51.4], [67.5, 55.5], [66.5, 59.5], [62.5, 59.6]],
  [[58.5, 57], [54.6, 60.5], [50, 62.8]],
  // east: east road → middle → fenced yard
  [[90.5, 31], [95, 31.6], [99, 34.4], [104, 33], [107, 36.5], [104.5, 40.5], [100, 40], [96, 43.4], [90.8, 42]],
  [[104.5, 40.5], [106.5, 44.5], [102.5, 47.8]],
  [[99, 34.4], [95.5, 37.4], [100, 40]],
  [[96, 43.4], [99, 46.8], [102.5, 47.8]],
];

// --- ground ----------------------------------------------------------------------------

/** A path with square corners, like the sketch. */
function street(b: MapBuilder, points: Point[], radius: number): void {
  for (let i = 1; i < points.length; i++) b.path('dirt', [points[i - 1], points[i]], radius);
}

function paintTerrain(b: MapBuilder): void {
  // Start: cobbles ringed by packed dirt.
  b.ellipse('dirt', START.x, START.y, 10, 7.6);
  b.ellipse('cobble', START.x, START.y, 8.7, 6.4);

  // West road, with a branch north that turns right.
  street(b, [[4.5, 37.4], [14.7, 36.2], [48, 35]], 2);
  street(b, [[14.7, 36], [14.7, 17], [27.5, 17]], 2.1);
  // Plus-shaped square in the north and its lane to the north road.
  b.fillTiles('dirt', 36, 6, 40, 13);
  b.fillTiles('dirt', 34, 9, 43, 11);
  street(b, [[43, 10], [67, 10]], 1.1);
  // North road, stepping up to the top road and the island pond.
  street(b, [[57, 29], [57, 22.5], [65, 20.5], [65, 15], [68, 13], [68.4, 9]], 2.2);
  street(b, [[66, 7.2], [91, 8.6]], 1.5);
  // East road and its climb to the island's south bridge.
  street(b, [[66, 34.6], [89, 34.6], [89, 25.5], [102, 25.3], [102, 17]], 2);
  // South road, stepping left.
  street(b, [[51.8, 41], [51.8, 46], [46.9, 47.8], [46.9, 56.8], [42.8, 57.6], [42.8, 63.5]], 1.6);
  // Corner lane.
  street(b, [[79.7, 64], [79.7, 58], [83, 58]], 1.9);

  // Neighbourhood lanes, and a thin dirt trail through the woods.
  for (const lane of LANES) street(b, lane, 0.9);
  for (const trail of TRAILS) b.path('dirt', trail, 0.75);

  // Small pond beside the north road.
  b.ellipse('water', 56.6, 14.1, 2.6, 2.2);
  b.ellipse('water', 57.9, 17.3, 3.7, 2.5);
  // Big pond in the south-west.
  b.polygon('water', [
    [8.1, 57.6], [10.3, 52.4], [13.7, 49.9], [17.3, 50.2], [23, 48.4], [27, 45.4], [30.5, 43.8], [34.2, 43.3], [37.4, 45.4], [38.2, 48.5],
    [37.8, 53], [35.8, 56.7], [31.5, 58.6], [26.2, 59], [20.8, 61.4], [14.1, 63.3], [9.6, 61.8],
  ]);
  // Pond with an island in the north-east corner.
  b.polygon('water', [
    [91, 9.6], [92.6, 7.2], [96, 6], [100, 5.6], [105, 6], [108, 7.5], [108.8, 11], [108, 15.2], [105, 16.8], [99, 16], [95.5, 14], [92.5, 12.6],
  ]);
  b.ellipse('water', 102, 10.4, 4.9, 3.1, false);
}

function placeBridges(b: MapBuilder): void {
  // West bridge: path → island.
  for (let x = 90; x <= 97; x++) b.placePx('bridge', b.px(x), b.px(9.4), { force: true });
  b.walkableOverrides.push({ x: b.px(90), y: b.px(9.4) - 13, w: b.px(8) + 4, h: 26 });
  // South bridge.
  for (let y = 13; y <= 16; y++) b.placePx('dock', b.px(102), b.px(y), { force: true });
  b.walkableOverrides.push({ x: b.px(102) - 13, y: b.px(13) - 4, w: 26, h: b.px(4) + 8 });
}

// --- structures --------------------------------------------------------------------------

function placeHedges(b: MapBuilder): void {
  // West: above and below the fruit tree.
  b.hedgeRect(21, 21, 29, 22);
  b.hedgeRect(19, 30, 27, 31);
  // Big corner wall north-west of the start.
  b.hedgeRect(34, 20, 46, 22);
  b.hedgeRect(34, 20, 36, 31);
  // Corner wall south-west of the start.
  b.hedgeRect(37, 39, 44, 40);
  b.hedgeRect(43, 39, 44, 45);
  // Around the big pond.
  b.hedgeRect(9, 41, 11, 45);
  b.hedgeRect(20, 40, 26, 41);
  b.hedgeRect(22, 63, 24, 66);
  // South-east of the start: an upright with an arm and a foot.
  b.hedgeRect(76, 39, 77, 50);
  b.hedgeRect(78, 41, 88, 42);
  b.hedgeRect(78, 49, 82, 50);
  // Beside the corner homes.
  b.hedgeRect(72, 52, 73, 58);

  // The maze. Its only way in is from the top road.
  b.hedgeRect(79, 10, 79, 15);
  b.hedgeRect(73, 15, 83, 15);
  b.hedgeRect(85, 10, 85, 12);
  b.hedgeRect(82, 12, 85, 12);
  b.hedgeRect(89, 10, 89, 15);
  b.hedgeRect(86, 15, 89, 15);
  b.hedgeRect(86, 15, 86, 18);
  b.hedgeRect(86, 18, 88, 18);
  b.hedgeRect(88, 18, 88, 22);
  b.hedgeRect(84, 22, 88, 22);
  b.hedgeRect(84, 20, 84, 22);
  b.hedgeRect(79, 20, 84, 20);
  b.hedgeRect(79, 20, 79, 22);
  b.hedgeRect(73, 22, 79, 22);
  b.hedgeRect(73, 15, 73, 22);
  b.commitHedges();
}

function placeFences(b: MapBuilder): void {
  // Yard above the east road, open at the bottom; its right side is shorter.
  b.fenceLine(71, 25, 84, 25);
  b.fenceLine(71, 25, 71, 31);
  b.fenceLine(84, 25, 84, 30);
  // Yard in the south-east corner, open at the bottom.
  b.fenceLine(92, 50, 107, 50);
  b.fenceLine(92, 50, 92, 60);
  b.fenceLine(107, 50, 107, 58);
  b.commitFences();
}

/** Every F on the sketch, plus one extra. */
const FRUIT_TREES: [ObjectKind, number, number][] = [
  ['tree_apple', 6.5, 9], // top-left corner
  ['tree_apple', 10, 26.4], // left of the branch road
  ['tree_cherry', 24.5, 26.6], // between the two walls
  ['tree_pear', 49.5, 8], // north homes
  ['tree_cherry', 76.5, 18.8], // in the maze
  ['tree_orange', 40, 44.3], // under the corner wall
  ['tree_pear', 18.5, 46.6], // above the big pond
  ['tree_apple', 13, 66.8], // bottom-left corner
  ['tree_orange', 81.5, 45.8], // between the arm and the foot
  ['tree_peach', 99.5, 55.5], // fenced yard
  ['tree_cherry', 65, 64], // south copse
  ['tree_pear', 77.5, 28.8], // yard above the east road (not on the sketch)
];

/**
 * Great trees, which two foxes shake together. Each needs room on both sides.
 * (Triple trees for three foxes exist too, but none is on the map for now: put
 * a `duo_` and a `triple_` tree in the same place to use one.)
 */
const GREAT_TREES: [ObjectKind, number, number][] = [
  ['great_orange', 60, 8.2], // north lawn
  ['great_cherry', 31.5, 41], // above the big pond
  ['great_peach', 98.5, 64.4], // south-east lawn
  ['great_peach', 102, 10.8], // on the island
];

/** More ordinary trees for three foxes, and again for four, spread over the open lawns. */
const EXTRA_TREES: [ObjectKind, number, number][] = [
  ['tree3_orange', 40, 28], // inside the big corner wall
  ['tree3_apple', 71.5, 40], // south-east of the square
  ['tree3_pear', 42, 48.5], // right of the big pond
  ['tree3_cherry', 80, 5.5], // north edge
  ['tree3_peach', 30, 13], // north-west lawn
  ['tree3_apple', 94.5, 21.5], // below the maze
  ['tree4_cherry', 66.5, 25], // north-east of the square
  ['tree4_pear', 27.5, 66.5], // below the big pond
  ['tree4_orange', 47.5, 67], // south edge
  ['tree4_apple', 88.5, 53], // south-east homes
  ['tree4_cherry', 104.5, 54.5], // fenced yard
  ['tree4_pear', 6.5, 29.5], // west homes
];

const WINDMILL = { x: 45.5, y: 27.6 };

function placeFruitTrees(b: MapBuilder): void {
  for (const [kind, x, y] of GREAT_TREES) {
    b.place(kind, x, y, { force: true });
    b.reserve(x - 3.6, y - 1.6, x + 3.6, y + 2.8);
  }
  // Great trees are left out of solo games, which would leave the island bare.
  b.place('solo_peach', 102, 10.8, { force: true });
  for (const [kind, x, y] of [...FRUIT_TREES, ...EXTRA_TREES]) {
    b.place(kind, x, y, { force: true });
    // Room to shake it and for fruit to land.
    b.reserve(x - 2.4, y - 1.4, x + 2.4, y + 2.4);
  }
}

const HOMES: Point[] = [
  // North homes, round the square and along the lane.
  [31.4, 8.2], [45.4, 7.9], [53.6, 7.9], [44.8, 15.4], [48.4, 15.4], [37.6, 17.6],
  // West homes, off the branch road.
  [6.2, 19.5], [9.8, 19.5], [8.5, 34.3],
  // Round the big pond.
  [14.6, 43.8], [6, 47.8], [6, 51.8], [6.5, 67], [42, 54.4],
  // Pond Street, south of the big pond.
  [31.6, 61.6], [35.2, 61.6], [33.4, 67.2], [37, 67.2],
  // Corner homes, round the lane.
  [77.6, 54.8], [81.2, 54.8], [75.6, 62.6], [87.8, 59.2], [84.2, 65.6], [87.8, 65.6],
];
const COTTAGES: ObjectKind[] = ['cottage_red', 'cottage_blue', 'cottage_green', 'cottage_gold'];
const GARDEN: ObjectKind[] = ['tulips', 'flowers_red', 'daisies', 'lavender', 'flowers_yellow', 'foxgloves', 'flowers_pink'];

function placeHomes(b: MapBuilder): void {
  HOMES.forEach(([x, y], i) => b.place(COTTAGES[(i * 3 + Math.floor(i / 4)) % 4], x, y, { force: true }));
  // Front gardens, once every home stands so nothing overlaps.
  HOMES.forEach(([x, y], i) => {
    // Stepping stones from the door to a street close by.
    const toStreet = [1, 2, 3].find((k) => b.terrainAt(b.px(x), b.px(y + k), 0, ['dirt']));
    for (let k = 0; k < (toStreet ?? 1); k++) b.place('stepstones', x, y + 1 + k);
    b.place('mailbox', x + 1, y + 0.75);
    const flowers = GARDEN[i % GARDEN.length];
    for (const dx of [-1.5, -0.8, 1.6]) b.place(flowers, x + dx, y + 0.55);
    // Picket fence across the front, open at the door, where there's room to walk round it.
    for (const dx of [-1.3, 1.3]) b.place('picket', x + dx, y + 1.5, { margin: 1 });
    if (i % 3 === 0) b.place(i % 2 ? 'bush_rose' : 'bush_hydrangea', x - 1.9, y - 0.1, { margin: 0 });
  });
  for (const [x, y] of [[33.3, 9.6], [44.2, 11.9], [57, 11.9], [12, 21.9], [40.4, 64.9], [32, 64.9], [82.6, 61], [77.2, 56.8]]) b.place('lamppost', x, y);
  b.place('well', 36.2, 5.6);
  for (const [x, y] of [[33, 15.2], [41.8, 13], [24, 64.9]]) b.place('bench', x, y);
}

function dressStart(b: MapBuilder): void {
  // North-west of the square, in front of the big corner wall. Kept clear, so it's in full view.
  b.place('windmill', WINDMILL.x, WINDMILL.y, { force: true });
  b.reserve(WINDMILL.x - 2, WINDMILL.y - 2, WINDMILL.x + 2, WINDMILL.y + 1);
  for (const [x, y] of [[48.6, 29.6], [65.4, 29.6], [47.6, 42.4], [66, 42.6]]) b.place('lamppost', x, y, { force: true });
  const ring: ObjectKind[] = ['flowers_red', 'flowers_yellow', 'flowers_pink', 'tulips', 'flowers_white', 'flowers_purple'];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    b.place(ring[i % ring.length], START.x + Math.cos(a) * 11.2, START.y + Math.sin(a) * 8.8 + 0.5);
  }
}

// --- trees ----------------------------------------------------------------------------------

function placeForestEdge(b: MapBuilder): void {
  // Solid ring so nobody reaches the very edge of the world.
  const T = b.T;
  const band = 2;
  b.blockers.push(
    { x: 0, y: 0, w: W * T, h: band * T },
    { x: 0, y: (H - band) * T, w: W * T, h: band * T },
    { x: 0, y: 0, w: band * T, h: H * T },
    { x: (W - band) * T, y: 0, w: band * T, h: H * T },
  );
  const depth = (t: number, phase: number) => 3.2 + 0.4 * Math.sin(t * 0.4 + phase) + 0.3 * Math.sin(t * 0.13 + phase * 2);
  const spacing = 1.45;
  for (let gy = 0; gy < H / spacing + 1; gy++) {
    for (let gx = 0; gx < W / spacing + 1; gx++) {
      const x = gx * spacing + (hash2(gx, gy, 11) - 0.5) * 0.9 + 0.5;
      const y = gy * spacing + (hash2(gx, gy, 12) - 0.5) * 0.9 + 1;
      if (x < 0.4 || x > W - 0.4 || y < 1 || y > H + 0.4) continue;
      const inside = Math.min(y - depth(x, 0), H - y - depth(x, 2) + 1.2, x - depth(y, 4), W - x - depth(y, 6));
      if (inside > 0) continue;
      const roll = hash2(gx, gy, 13);
      b.place(roll < 0.12 ? 'tree_oak' : roll < 0.56 ? 'tree_pine' : 'tree_pine_b', x, y, { margin: 0 });
    }
  }
  for (const r of b.blockers) b.reserved.push(r);
}

/** Patches of wood (centre and radii): where the sketch has trees. */
const WOODS: [number, number, number, number][] = [
  [13, 9, 10, 6.5], [21, 9.5, 5.5, 5.5], // north-west
  [61, 50, 10.5, 5.5], [58, 58, 7, 8], [64.5, 60, 7, 9], [58.5, 65, 7.5, 5], // south
  [99, 35, 9, 7.5], [105, 38, 6, 9], [98.5, 43.5, 9, 5.8], // east
];

/** Thick, irregular woods that can only be crossed on the trails. */
function plantWoods(b: MapBuilder): void {
  const woods = new TerrainField(W, H);
  const open = new TerrainField(W, H);
  for (const [cx, cy, rx, ry] of WOODS) {
    for (let y = 2; y < H - 2; y++) {
      for (let x = 2; x < W - 2; x++) {
        const dx = (x + 0.5 - cx) / rx;
        const dy = (y + 0.5 - cy) / ry;
        const edge = 1 + 0.13 * Math.sin(Math.atan2(dy, dx) * 5 + cx) + (hash2(x, y, 51) - 0.5) * 0.16;
        if (Math.hypot(dx, dy) < edge) woods.set(x, y, true);
      }
    }
  }
  for (const trail of TRAILS) open.strokePath(trail.map(([x, y]) => ({ x: x - 0.5, y: y - 0.5 })), 1.35);
  // Clearings: round the fruit trees and a couple of glades.
  for (const [x, y, rx, ry] of [[6.5, 9, 3.2, 3], [65, 64, 3.6, 3.2], [59, 49.6, 2.4, 2], [99.5, 40, 2.6, 2.2], [102.5, 47.8, 2.6, 1.8]]) open.fillEllipse(x - 0.5, y - 0.5, rx, ry);

  const solid = new TerrainField(W, H);
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const r = b.tileRect(x, y, x + 1, y + 1);
      // Leave a walkway round homes, hedges and fences.
      const near = { x: r.x - 14, y: r.y - 12, w: r.w + 28, h: r.h + 24 };
      if (woods.get(x, y) && !open.get(x, y) && b.tileIsGrass(x, y) && !b.isReserved(x, y) && !b.isSolid(near)) solid.set(x, y, true);
    }
  }
  // Drop stray single tiles.
  for (let y = 2; y < H - 2; y++)
    for (let x = 2; x < W - 2; x++)
      if (solid.get(x, y) && solid.get(x - 1, y) + solid.get(x + 1, y) + solid.get(x, y - 1) + solid.get(x, y + 1) < 2) solid.set(x, y, false);

  const cells: Point[] = [];
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      if (!solid.get(x, y)) continue;
      cells.push([x, y]);
      if (solid.get(x - 1, y)) continue;
      let end = x;
      while (solid.get(end + 1, y)) end++;
      const r = b.tileRect(x, y, end + 1, y + 1);
      b.blockers.push(solid.get(x, y - 1) ? r : { x: r.x, y: r.y + 4, w: r.w, h: r.h - 4 });
    }
  }
  // Trees in a scattered order, never so close that they hide a trail behind them.
  const planted: Point[] = [];
  const spaced = (x: number, y: number, gap: number) => planted.every(([px, py]) => Math.hypot(px - x, (py - y) * 1.25) >= gap);
  const clear = (x: number, y: number, rows: number) => {
    for (let k = 1; k <= rows; k++) for (const dx of rows > 1 ? [-1, 0, 1] : [0]) if (open.get(x + dx, y - k)) return false;
    return true;
  };
  for (const [x, y] of [...cells].sort((p, q) => hash2(p[0], p[1], 52) - hash2(q[0], q[1], 52))) {
    const px = x + 0.5 + (hash2(x, y, 53) - 0.5) * 0.5;
    const py = y + 0.9;
    const roll = hash2(x, y, 54);
    const kind: ObjectKind = roll < 0.34 ? 'tree_oak' : roll < 0.54 ? 'tree_birch' : roll < 0.78 ? 'tree_pine' : 'tree_pine_b';
    const oak = kind === 'tree_oak';
    if (!clear(x, y, oak ? 2 : 1) || !spaced(px, py, oak ? 1.5 : 1.15)) continue;
    b.place(kind, px, py, { force: true, flipX: hash2(x, y, 55) < 0.5 });
    planted.push([px, py]);
  }
  // Undergrowth fills what's left, thickest along the trails.
  const shrubs: ObjectKind[] = ['bush', 'bush', 'bush_berry', 'bush', 'bush_hydrangea', 'bush_rose'];
  for (const [x, y] of cells) {
    const edge = !solid.get(x - 1, y) || !solid.get(x + 1, y) || !solid.get(x, y - 1) || !solid.get(x, y + 1);
    if (!spaced(x + 0.5, y + 0.9, 0.75) || (!edge && hash2(x, y, 56) < 0.5)) continue;
    const kind = edge ? shrubs[Math.floor(hash2(x, y, 57) * shrubs.length)] : 'fern';
    b.place(kind, x + 0.5 + (hash2(x, y, 58) - 0.5) * 0.2, y + 0.92, { force: true });
  }
}

// --- small things ------------------------------------------------------------------------------

function dressPonds(b: MapBuilder): void {
  const water = b.terrain.water;
  for (let ty = 3; ty < H - 3; ty++) {
    for (let tx = 3; tx < W - 2; tx++) {
      const bridged = b.walkableOverrides.some((r) => {
        const x = b.px(tx + 0.5);
        const y = b.px(ty + 0.5);
        return x > r.x - 20 && x < r.x + r.w + 20 && y > r.y - 20 && y < r.y + r.h + 20;
      });
      if (bridged) continue;
      const around = [water.get(tx + 1, ty), water.get(tx - 1, ty), water.get(tx, ty + 1), water.get(tx, ty - 1)];
      if (!water.get(tx, ty)) {
        if (around.some(Boolean) && hash2(tx, ty, 3) < 0.5) b.place(hash2(tx, ty, 4) < 0.55 ? 'reeds' : 'irises', tx + 0.5, ty + 0.95);
      } else if (around.every(Boolean) && hash2(tx, ty, 5) < 0.09) {
        b.place(hash2(tx, ty, 6) < 0.3 ? 'lilypad_flower' : 'lilypad', tx + 0.5, ty + 0.5, { allowTerrain: ['water'] });
      }
    }
  }
}

const MEADOW: ObjectKind[] = ['daisies', 'lavender', 'flowers_yellow', 'foxgloves', 'flowers_blue', 'tulips', 'flowers_pink', 'flowers_white', 'flowers_red', 'sunflower', 'flowers_purple'];
const LOOSE: ObjectKind[] = ['grass_tuft', 'grass_tuft', 'fern', 'pebbles', 'daisies', 'flowers_white', 'flowers_yellow', 'flowers_blue'];

function scatterFlora(b: MapBuilder): void {
  // Rocks, logs and bushes as landmarks.
  for (const [kind, x, y] of [
    ['rock_large', 31.5, 29], ['rock_mossy', 52, 23.5], ['log', 42, 27], ['rock_mossy', 70, 29.6], ['log', 92.5, 21.5], ['stump', 95, 19.5],
    ['rock_large', 69.5, 23.4], ['rock_mossy', 27, 36.2], ['log', 72, 44], ['rock_large', 97, 66], ['stump', 105, 64], ['log', 31, 24.5], ['rock_small', 88, 46],
  ] as [ObjectKind, number, number][]) b.place(kind, x, y);

  // Drifts of one flower, thinning out towards their edge.
  for (let gy = 0; gy < H / 6; gy++) {
    for (let gx = 0; gx < W / 6; gx++) {
      if (hash2(gx, gy, 61) > 0.72) continue;
      const cx = gx * 6 + hash2(gx, gy, 62) * 6;
      const cy = gy * 6 + hash2(gx, gy, 63) * 6;
      const radius = 1.6 + hash2(gx, gy, 64) * 1.9;
      const kind = MEADOW[Math.floor(hash2(gx, gy, 65) * MEADOW.length)];
      const friend = MEADOW[Math.floor(hash2(gx, gy, 66) * MEADOW.length)];
      for (let y = Math.floor(cy - radius); y <= cy + radius; y++) {
        for (let x = Math.floor(cx - radius); x <= cx + radius; x++) {
          const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.2) / radius;
          if (d > 1 || hash2(x, y, 67) > 0.95 - d * 0.55) continue;
          b.place(hash2(x, y, 68) < 0.82 ? kind : friend, x + 0.5 + (hash2(x, y, 24) - 0.5) * 0.5, y + 0.85 + (hash2(x, y, 25) - 0.5) * 0.4);
        }
      }
      // Some drifts gather round a flowering bush.
      if (hash2(gx, gy, 69) < 0.45) b.place(hash2(gx, gy, 70) < 0.5 ? 'bush_rose' : 'bush_hydrangea', cx, cy, { margin: 12 });
    }
  }

  for (let ty = 2; ty < H - 2; ty++) {
    for (let tx = 2; tx < W - 2; tx++) {
      if (hash2(tx, ty, 21) > 0.11) continue;
      const k = hash2(tx, ty, 22);
      const woods = b.regionAt(tx + 0.5, ty + 0.5)?.kind === 'woodland';
      const kind = woods && k < 0.4 ? 'mushrooms' : LOOSE[Math.floor(hash2(tx, ty, 23) * LOOSE.length)];
      b.place(kind, tx + 0.5 + (hash2(tx, ty, 24) - 0.5) * 0.5, ty + 0.85 + (hash2(tx, ty, 25) - 0.5) * 0.4);
    }
  }
}

function paintGrass(b: MapBuilder): void {
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) {
      const variant = hash2(tx, ty, 31) < 0.5 ? 0 : 1 + Math.floor(hash2(tx, ty, 32) * 7);
      b.grass[ty * W + tx] = hash2(tx, ty, 33) < 0.05 ? meadowTile(variant) : grassTile(variant);
    }
  }
}

function placeSpawns(b: MapBuilder): void {
  // One per fox. Index 0 is player 1.
  for (const [x, y] of [[57, 39.4], [53, 38.4], [61, 38.4], [52.4, 34]]) b.spawnPoints.push({ x: b.px(x), y: b.px(y) });
  // Guards start in the same place, across from the foxes.
  for (const [x, y] of [[55, 35], [59, 35]]) b.guardPosts.push({ x: b.px(x), y: b.px(y) });
}
