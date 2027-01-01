// "Sweet Day Orchard" — the authored layout of the first map.
//
//   ┌──────────────────────── forest edge ────────────────────────┐
//   │  Apple Orchard     Farmstead (barn, windmill,    Cherry      │
//   │  (fenced, gates)   farmhouse, vegetable garden)   Grove      │
//   │                           │                                  │
//   │  Woodlot ───────── Village Green (plaza) ───── Keeper's Hut  │
//   │  (shed, logs)        open central clearing      & market     │
//   │      │                    │              ╲                   │
//   │  Pear Pond (dock)    Wildflower Meadow    Peach & Orange     │
//   │                      (little pond, oak)   Orchard            │
//   └──────────────────────────────────────────────────────────────┘
//
// Everything structural is placed by hand (in tile units). Only small
// decoration (flowers, tufts, pebbles, forest density) uses the seeded RNG,
// constrained by region rules — the world is identical on every load.

import { MAP_HEIGHT_TILES, MAP_WIDTH_TILES, TILE_SIZE } from '../config/gameConfig.ts';
import { MapBuilder } from './MapBuilder.ts';
import type { MapData } from './MapData.ts';
import type { ObjectKind } from './objectCatalog.ts';
import { plantHedges } from './hedges.ts';
import { hash2 } from './rng.ts';
import { grassTile, meadowTile } from './tileset.ts';

const W = MAP_WIDTH_TILES;
const H = MAP_HEIGHT_TILES;
const PLAZA = { x: 48, y: 37 };

/** Stops of the start menu's camera tour (tiles): once round every area. */
export const MENU_TOUR: readonly [number, number][] = [
  [48, 37], [46, 16], [76, 14], [76, 35], [77, 56], [50, 58], [22, 54], [16, 36], [19, 16],
];

export function buildOrchardMap(): MapData {
  const b = new MapBuilder(W, H, TILE_SIZE, 0x5eed_da70);

  defineRegions(b);
  paintTerrain(b);
  reserveOpenSpace(b);
  placeVillageGreen(b);
  placeFarmstead(b);
  placeAppleOrchard(b);
  placeCherryGrove(b);
  placeWoodlot(b);
  placeKeepersCorner(b);
  placePearPond(b);
  placeMeadow(b);
  placePeachOrangeOrchard(b);
  placeTownHouses(b);
  b.commitFences();
  placeForestEdge(b);
  placeHedgesAndRocks(b);
  placeSpawns(b);
  plantHedges(b, ROADS.map((road) => road.points), { x0: 6, y0: 7, x1: 90, y1: 65 });
  scatterFlora(b);
  paintGrass(b);

  return b.finish('orchard', 'Sweet Day Orchard');
}

// --- regions -----------------------------------------------------------------------

function defineRegions(b: MapBuilder): void {
  b.region('green', 'Village Green', 'clearing', 37, 28, 60, 46);
  b.region('farm', 'Farmstead', 'farm', 32, 5, 63, 20);
  b.region('apple', 'Apple Orchard', 'orchard', 8, 7, 29, 25);
  b.region('cherry', 'Cherry Grove', 'orchard', 66, 6, 91, 25);
  b.region('woodlot', 'Woodlot', 'woodland', 5, 27, 27, 42);
  b.region('keeper', "Keeper's Corner", 'village', 64, 27, 91, 44);
  b.region('pond', 'Pear Pond', 'pond', 5, 43, 33, 66);
  b.region('meadow', 'Wildflower Meadow', 'meadow', 35, 47, 61, 67);
  b.region('stone', 'Peach & Orange Orchard', 'orchard', 63, 46, 91, 67);
}

// --- terrain -----------------------------------------------------------------------

const R = 1.15;
const ROADS: { points: [number, number][]; radius: number }[] = [
  // Main roads out of the plaza.
  { points: [[48, 33], [48.5, 29], [47, 24.5], [45.5, 20.5], [45, 17.5]], radius: R }, // north → farm
  { points: [[44, 37], [38, 37.5], [32, 36], [26, 35.5], [20, 36.5], [14.5, 34.5], [13, 30], [15.5, 27], [17.5, 24.5], [17.5, 21], [18, 17.4]], radius: R }, // west → woodlot → apple orchard
  { points: [[52, 37], [58, 37.5], [64, 36.5], [70, 37.5], [75, 37], [80, 35.6]], radius: R }, // east → keeper's hut
  { points: [[48, 27], [54, 25.5], [60, 23.5], [65, 21.5], [69, 19.5], [73, 18.5]], radius: R * 0.95 }, // NE → cherry grove
  { points: [[51.5, 40.5], [56, 44], [61, 47], [66, 49.3], [72, 49.6], [78, 50], [78, 56], [78.5, 64]], radius: R }, // SE → peach & orange
  { points: [[48, 41], [47.5, 46], [46, 51], [47, 55]], radius: R * 0.95 }, // south → meadow
  { points: [[31, 36], [31.5, 42], [30.5, 48], [29, 54], [26, 58.6], [22.5, 59]], radius: R * 0.9 }, // to the pond dock
];

function paintTerrain(b: MapBuilder): void {
  // Village green plaza: cobbles ringed by packed dirt.
  b.ellipse('dirt', PLAZA.x, PLAZA.y, 5.8, 5.0);
  b.ellipse('cobble', PLAZA.x, PLAZA.y, 4.6, 3.9);

  for (const road of ROADS) b.path('dirt', road.points, road.radius);
  b.ellipse('dirt', 47, 56, 2.2, 1.6);

  // Farmyard and garden approach.
  b.ellipse('dirt', 45, 15.8, 8.5, 1.9);
  b.path('dirt', [[52, 15.8], [55.5, 14.6], [57.5, 13.2]], 0.85);
  // Lane from the farmyard into the apple orchard and across it.
  b.path('dirt', [[37, 16.6], [33, 17.2], [29, 17.2], [20, 17.3], [11, 17.2]], 0.9);
  // Doorsteps.
  b.ellipse('dirt', 80, 36, 1.4, 1.1);
  b.ellipse('dirt', 9.5, 33.9, 1.3, 0.8);
  b.path('dirt', [[9.5, 34.1], [12, 34.6], [14.5, 34.6]], 0.8);

  // Vegetable garden (tilled soil) inside the farm fence.
  b.fillTiles('soil', 54, 8, 60, 11);

  // Pear Pond — an organic union of overlapping ellipses.
  b.ellipse('water', 19, 50, 7, 4.5);
  b.ellipse('water', 14, 48.5, 4, 3.5);
  b.ellipse('water', 24, 52.5, 4.5, 3.2);
  b.ellipse('water', 18, 53.5, 4.5, 3);
  b.ellipse('water', 21, 46.8, 3.5, 2);
  // Little meadow pond.
  b.ellipse('water', 54, 57.5, 3.2, 2.3);
  b.ellipse('water', 56.3, 58.6, 2, 1.6);
  // Cherry grove lily pool.
  b.ellipse('water', 84.5, 12, 2.4, 1.8);
}

function reserveOpenSpace(b: MapBuilder): void {
  // The plaza stays open; everything around it is lanes.
  b.reserve(42, 32, 55, 42);
  // The guards' post outside the keeper's hut.
  b.reserve(70, 36, 83, 39.5);
  // The keeper's flower garden.
  b.reserve(83, 36, 90, 42);
  // Farmyard, orchard lanes and gateways.
  b.reserve(36, 14, 54, 18);
  b.reserve(10, 16, 28, 18.6);
}

// --- areas ---------------------------------------------------------------------------

function placeVillageGreen(b: MapBuilder): void {
  // Lamps around the plaza.
  for (const [x, y] of [[42.5, 33.5], [53.5, 33.5], [42.5, 41.6], [55, 40.8]]) b.place('lamppost', x, y, { force: true });
  b.place('well', 40, 32, { force: true });
  b.place('bench', 56, 32.5, { force: true });
  b.place('bench', 40.5, 43.5, { force: true });
  b.place('signpost', 51.5, 31.6, { force: true });
  b.place('signpost', 44.6, 43.6, { force: true, flipX: true });
  // Flower beds hugging the plaza ring.
  const ring: ObjectKind[] = ['flowers_red', 'flowers_yellow', 'flowers_pink', 'tulips', 'flowers_white', 'flowers_purple'];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.1;
    const x = PLAZA.x + Math.cos(a) * 7.2;
    const y = PLAZA.y + Math.sin(a) * 6.2 + 0.5;
    b.place(ring[i % ring.length], x, y);
  }
}

/** Rows of cottages with alleys between them, on either side of the plaza. */
function placeTownHouses(b: MapBuilder): void {
  const houses: [number, number][] = [
    [37.5, 25], [41.5, 25], [37.5, 29.5], [41.5, 29.5], // north-west rows
    [54, 30], [58, 30], [54, 22], // north-east
    [62, 41.5], [66, 41.5], [66, 32], // Keeper's street
    [35.5, 42.5], [39.5, 47.5], [43, 47.5], [51.5, 47.5], // south
  ];
  houses.forEach(([x, y], i) => b.place(i % 2 ? 'cottage_blue' : 'cottage_red', x, y, { margin: 8 }));
}

function placeFarmstead(b: MapBuilder): void {
  b.place('barn', 40, 14, { force: true });
  b.place('windmill', 34.5, 14.2, { force: true });
  b.place('cottage_red', 50.5, 14, { force: true });
  // Hay & crates around the barn.
  for (const [x, y] of [[36.6, 13.4], [37.4, 12.6], [43.6, 13.8], [44.6, 13.6]]) b.place('haybale', x, y, { force: true });
  b.place('crate', 46.2, 13.8, { force: true });
  b.place('barrel', 47.3, 13.7, { force: true });
  b.place('barrel', 53.4, 13.7, { force: true });
  b.place('fruit_basket', 49.5, 18.7, { force: true });
  // Vegetable garden with fence, crops and a scarecrow.
  b.fenceRect(53, 7, 61, 12, [[57, 12]]);
  for (let y = 8; y <= 11; y++) {
    for (let x = 54; x <= 60; x++) {
      if (x === 57 && y === 10) continue;
      const kind: ObjectKind = y === 11 && x % 2 === 0 ? 'pumpkin' : 'cabbage';
      if ((x + y) % 2 === 0 || kind === 'pumpkin') b.place(kind, x + 0.5, y + 0.9, { force: true });
    }
  }
  b.place('scarecrow', 57.5, 10.9, { force: true });
  // A few sunflowers along the farmhouse.
  for (const x of [47.5, 48.5, 49.5]) b.place('sunflower', x, 11.4, { force: true });
}

function placeAppleOrchard(b: MapBuilder): void {
  b.fenceRect(8, 7, 28, 24, [[28, 16], [28, 17], [17, 24], [18, 24]]);
  // The map has exactly 15 fruit trees in total, three of each kind, spread over the orchards.
  for (const [x, y] of [[12, 11], [24, 13], [13, 21]]) b.place('tree_apple', x, y, { force: true });
  b.place('fruit_basket', 26, 18.8, { force: true });
  b.place('crate', 26.8, 15.2, { force: true });
  b.place('crate', 25.9, 15.4, { force: true });
  b.place('bench', 10.5, 23.4, { force: true });
}

function placeCherryGrove(b: MapBuilder): void {
  for (const [x, y] of [[72, 11], [80, 13.6], [84, 21]]) b.place('tree_cherry', x, y, { force: true });
  for (const [x, y] of [[87, 22.8], [88.4, 23.2], [89.6, 22.6]]) b.place('beehive', x, y, { force: true });
  b.place('bench', 82, 15.6, { force: true });
  b.place('reeds', 82.2, 11.3);
  b.place('reeds', 87, 13.2);
  b.place('lilypad_flower', 84.2, 12.2, { allowTerrain: ['water'] });
  b.place('rock_small', 86.6, 10.6);
}

function placeWoodlot(b: MapBuilder): void {
  b.place('shed', 9.5, 32.5, { force: true });
  b.place('crate', 12, 32.3, { force: true });
  b.place('barrel', 7, 32.4, { force: true });
  b.place('log', 11, 39, { force: true });
  b.place('log', 18.5, 40.2, { force: true });
  for (const [x, y] of [[20, 32.5], [23.5, 39.5], [8, 37.5], [16.5, 31]]) b.place('stump', x, y, { force: true });
  b.place('rock_large', 24, 31.5);
  b.place('rock_mossy', 7.5, 41.5);
  for (const [x, y] of [[22, 29], [6.5, 29], [26, 42], [14.5, 42.2]]) b.place('tree_oak', x, y);
  b.scatter(['mushrooms', 'grass_tuft'], 15, 37.5, 5, 6);
}

function placeKeepersCorner(b: MapBuilder): void {
  b.place('cottage_blue', 80, 35, { force: true });
  b.place('market_stall', 73.5, 35, { force: true });
  for (const [x, y] of [[70.6, 34.6], [71.4, 35.4]]) b.place('barrel', x, y, { force: true });
  b.place('crate', 76.2, 34.8, { force: true });
  b.place('fruit_basket', 69.5, 34.8, { force: true });
  b.place('lamppost', 76.5, 39.3, { force: true });
  b.place('signpost', 63.2, 34.3, { force: true });
  // Fenced flower garden beside the hut.
  b.fenceRect(84, 37, 89, 41, [[84, 39]]);
  for (let y = 38; y <= 40; y++)
    for (let x = 85; x <= 88; x++) b.place(y === 38 ? 'sunflower' : (x + y) % 2 ? 'tulips' : 'flowers_purple', x + 0.5, y + 0.9, { force: true });
  b.place('haybale', 68.5, 40.5);
  b.place('pumpkin', 70, 41.2);
}

function placePearPond(b: MapBuilder): void {
  // Dock reaching into the pond from the south shore.
  const dockX = 22;
  for (let y = 51; y <= 57; y++) b.placePx('dock', b.px(dockX), b.px(y), { force: true });
  b.place('dock_post', 21.25, 51.6, { force: true });
  b.place('dock_post', 22.75, 51.6, { force: true });
  b.walkableOverrides.push({ x: b.px(dockX) - 13, y: b.px(51) + 1, w: 26, h: b.px(7) + 8 });
  // Pear trees around the water.
  for (const [x, y] of [[9, 44.5], [31, 58.8], [12, 60]]) b.place('tree_pear', x, y, { force: true });
  // Shore dressing: reeds on the bank, lily pads on the water.
  const water = b.terrain.water;
  for (let ty = 40; ty < 64; ty++) {
    for (let tx = 6; tx < 34; tx++) {
      const wet = water.get(tx, ty);
      const nearWater = !wet && (water.get(tx + 1, ty) || water.get(tx - 1, ty) || water.get(tx, ty + 1) || water.get(tx, ty - 1));
      const onDock = tx >= dockX - 1 && tx <= dockX && ty >= 50;
      if (nearWater && !onDock && hash2(tx, ty, 3) < 0.4) b.place('reeds', tx + 0.5, ty + 0.95);
      const deep = wet && water.get(tx + 1, ty) && water.get(tx - 1, ty) && water.get(tx, ty + 1) && water.get(tx, ty - 1);
      if (deep && hash2(tx, ty, 5) < 0.1) b.place(hash2(tx, ty, 6) < 0.3 ? 'lilypad_flower' : 'lilypad', tx + 0.5, ty + 0.5, { allowTerrain: ['water'] });
    }
  }
  b.place('rock_large', 27.5, 50.5);
  b.place('rock_small', 10, 50.5);
  b.place('rock_small', 25.5, 56.6);
  b.place('bench', 26.5, 61.5, { force: true });
}

function placeMeadow(b: MapBuilder): void {
  b.place('tree_oak', 41.5, 58);
  b.place('bench', 49.5, 55.2, { force: true });
  b.place('fruit_basket', 45.2, 55.4, { force: true });
  for (const [x, y] of [[37.5, 63], [38.8, 63.6], [40.1, 63.1]]) b.place('beehive', x, y, { force: true });
  for (const x of [52, 53, 54, 55]) b.place('sunflower', x, 53.2);
  // A small ring of standing stones by the little pond.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.place('rock_small', 47 + Math.cos(a) * 3.2, 62.5 + Math.sin(a) * 2.2);
  }
  b.place('rock_mossy', 58.5, 61.5);
  for (const [x, y] of [[52.2, 55.6], [57.8, 60.2], [51, 59.2]]) b.place('reeds', x, y);
}

function placePeachOrangeOrchard(b: MapBuilder): void {
  b.fenceLine(63, 51, 63, 64);
  b.fenceLine(67, 46, 76, 46);
  b.fenceLine(80, 46, 90, 46);
  for (const [x, y] of [[68, 53.5], [73.5, 61], [66.5, 62]]) b.place('tree_peach', x, y, { force: true });
  for (const [x, y] of [[83, 53.5], [88, 61], [82, 62]]) b.place('tree_orange', x, y, { force: true });
  b.place('crate', 76.6, 53.2, { force: true });
  b.place('crate', 76.6, 54.1, { force: true });
  b.place('fruit_basket', 79.7, 58.4, { force: true });
  b.place('haybale', 80, 48.5);
}

// --- forest edge -------------------------------------------------------------------

function placeForestEdge(b: MapBuilder): void {
  // Solid ring so the player never reaches the very edge of the world.
  const T = b.T;
  const band = 2;
  b.blockers.push(
    { x: 0, y: 0, w: W * T, h: band * T },
    { x: 0, y: (H - band) * T, w: W * T, h: band * T },
    { x: 0, y: 0, w: band * T, h: H * T },
    { x: (W - band) * T, y: 0, w: band * T, h: H * T },
  );
  // Organic inner edge: depth varies smoothly along each side.
  const depth = (t: number, phase: number) => 4.6 + 1.3 * Math.sin(t * 0.33 + phase) + 0.8 * Math.sin(t * 0.11 + phase * 2);
  const spacing = 1.45;
  for (let gy = 0; gy < H / spacing + 1; gy++) {
    for (let gx = 0; gx < W / spacing + 1; gx++) {
      const x = gx * spacing + (hash2(gx, gy, 11) - 0.5) * 0.9 + 0.5;
      const y = gy * spacing + (hash2(gx, gy, 12) - 0.5) * 0.9 + 1.0;
      if (x < 0.4 || x > W - 0.4 || y < 1 || y > H + 0.4) continue;
      const dTop = y - depth(x, 0);
      const dBottom = H - y - depth(x, 2) + 1.2;
      const dLeft = x - depth(y, 4);
      const dRight = W - x - depth(y, 6);
      if (Math.min(dTop, dBottom, dLeft, dRight) > 0) continue;
      const roll = hash2(gx, gy, 13);
      const kind: ObjectKind = roll < 0.16 ? 'tree_oak' : roll < 0.58 ? 'tree_pine' : 'tree_pine_b';
      b.place(kind, x, y, { margin: 0 });
    }
  }
  // Nothing else may be scattered into the solid band.
  for (const r of b.blockers) b.reserved.push(r);
}

function placeHedgesAndRocks(b: MapBuilder): void {
  // Hedge along the south of the cherry grove (with a gap for the path).
  for (const x of [68, 75.5, 79.5, 83.5, 87.5]) b.place('bush_large', x, 25.2);
  // Bush clusters marking path junctions and area edges.
  const clusters: [number, number][] = [
    [33, 30.5], [62, 30], [60, 44.5], [35.5, 44.5], [30.5, 25], [64.5, 26], [36, 52], [61, 52.5], [62.5, 41.5], [26.5, 45],
  ];
  for (const [x, y] of clusters) b.scatter(['bush', 'bush', 'bush_berry', 'bush_large'], x, y, 2.4, 3);
  // Boulders as natural obstacles.
  for (const [x, y] of [[34, 27.5], [61.5, 33.5], [28.5, 40.5], [66, 43.5], [57, 65], [44.5, 66], [33.5, 63]]) {
    b.place(hash2(x, y, 9) < 0.5 ? 'rock_large' : 'rock_mossy', x, y);
  }
  for (const [x, y] of [[30, 30.5], [59.5, 27.5], [36.5, 41], [64.5, 32.5], [53, 46.5], [42, 48.5]]) b.place('rock_small', x, y);
}

// --- flora & grass -------------------------------------------------------------------

const FLOWERS: ObjectKind[] = ['flowers_red', 'flowers_yellow', 'flowers_blue', 'flowers_white', 'flowers_pink', 'flowers_purple'];

function scatterFlora(b: MapBuilder): void {
  for (let ty = 2; ty < H - 2; ty++) {
    for (let tx = 2; tx < W - 2; tx++) {
      const region = b.regionAt(tx + 0.5, ty + 0.5);
      const density =
        region?.kind === 'meadow' ? 0.3 : region?.kind === 'clearing' ? 0.035 : region?.kind === 'orchard' ? 0.07 : region?.kind === 'woodland' ? 0.09 : 0.06;
      const h = hash2(tx, ty, 21);
      if (h > density) continue;
      const k = hash2(tx, ty, 22);
      let kind: ObjectKind;
      if (region?.kind === 'meadow') kind = k < 0.75 ? FLOWERS[Math.floor(hash2(tx, ty, 23) * FLOWERS.length)] : k < 0.9 ? 'tulips' : 'grass_tuft';
      else if (region?.kind === 'woodland') kind = k < 0.35 ? 'mushrooms' : k < 0.8 ? 'grass_tuft' : 'pebbles';
      else kind = k < 0.5 ? 'grass_tuft' : k < 0.88 ? FLOWERS[Math.floor(hash2(tx, ty, 23) * FLOWERS.length)] : 'pebbles';
      const ox = (hash2(tx, ty, 24) - 0.5) * 0.5;
      const oy = (hash2(tx, ty, 25) - 0.5) * 0.4;
      b.place(kind, tx + 0.5 + ox, ty + 0.85 + oy);
    }
  }
}

function paintGrass(b: MapBuilder): void {
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) {
      const region = b.regionAt(tx + 0.5, ty + 0.5);
      const h = hash2(tx, ty, 31);
      const meadowChance = region?.kind === 'meadow' ? 0.55 : region?.kind === 'clearing' ? 0.06 : 0.035;
      const variant = h < 0.5 ? 0 : 1 + Math.floor(hash2(tx, ty, 32) * 7);
      b.grass[ty * W + tx] = hash2(tx, ty, 33) < meadowChance ? meadowTile(variant) : grassTile(variant);
    }
  }
}

function placeSpawns(b: MapBuilder): void {
  // One per fox. Index 0 is player 1, at the south edge of the plaza.
  const pts: [number, number][] = [[48, 40.4], [45, 39.6], [51, 39.6], [44.6, 36.2], [51.4, 36.2]];
  for (const [x, y] of pts) b.spawnPoints.push({ x: b.px(x), y: b.px(y) });
  // Guards start in the same place, across from the foxes.
  for (const [x, y] of [[46.4, 36.4], [49.6, 36.4]]) b.guardPosts.push({ x: b.px(x), y: b.px(y) });
}
