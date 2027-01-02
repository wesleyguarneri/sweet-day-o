import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIP } from '../src/characters/characterDefs.ts';
import { FRUIT_COUNT_ODDS, EXTRA_FRUIT, fruitOfTree, isGreatTree, isSoloTree, treeHands, treeIsThere } from '../src/fruit/fruitCatalog.ts';
import { teamGoal } from '../src/game/Round.ts';
import { NavGrid } from '../src/guards/NavGrid.ts';
import { worldColliders } from '../src/world/objectCatalog.ts';
import { buildVillageMap } from '../src/world/VillageLayout.ts';
import { buildCollisionWorld } from '../src/world/worldCollision.ts';

const map = buildVillageMap();
const world = buildCollisionWorld(map);
const hb = PIP.motor.hitbox;
const T = map.tileSize;
const blocked = (x: number, y: number) => world.isBlocked({ x: x + hb.x, y: y + hb.y, w: hb.w, h: hb.h });
const count = (test: (kind: string) => boolean) => map.objects.filter((o) => test(o.kind)).length;

test('everything on the sketch is there', () => {
  assert.equal(map.objects.filter((o) => fruitOfTree(o.kind) && !isGreatTree(o.kind) && treeIsThere(o.kind, 1)).length, 13);
  assert.equal(map.objects.filter((o) => isGreatTree(o.kind) && treeIsThere(o.kind, 2)).length, 4);
  assert.equal(count((k) => k.startsWith('cottage')), 24);
  assert.ok(count((k) => k.startsWith('hedge_')) > 150);
  assert.ok(count((k) => k.startsWith('tree_')) > 250, 'woods');
  assert.ok(count((k) => k.startsWith('fence_')) > 50);
  assert.ok(count((k) => k === 'bridge') > 0 && count((k) => k === 'dock') > 0);
  for (const [x, y] of [[58, 16], [25, 54], [94, 11.5]]) assert.ok(map.terrain.water.containsPoint(x * T, y * T, T), `no pond at ${x},${y}`);
  assert.ok(!map.terrain.water.containsPoint(102 * T, 10 * T, T), 'no island');
});

test('homes stand apart from each other and from hedges, fences and trees', () => {
  const solid = map.objects.flatMap((o, i) => worldColliders(o.kind, o.x, o.y, o.flipX).map((c) => ({ c, i, kind: o.kind })));
  for (const a of solid.filter((s) => s.kind.startsWith('cottage'))) {
    for (const b of solid) {
      if (a.i === b.i) continue;
      const apart = a.c.x + a.c.w <= b.c.x || b.c.x + b.c.w <= a.c.x || a.c.y + a.c.h <= b.c.y || b.c.y + b.c.h <= a.c.y;
      assert.ok(apart, `${a.kind} at ${a.c.x / T},${a.c.y / T} overlaps ${b.kind}`);
    }
  }
});

test('the map is the same every time', () => {
  assert.deepEqual(buildVillageMap().objects, map.objects);
});

test('spawns are free and nothing solid stands on a path or in water', () => {
  for (const s of [...map.spawnPoints, ...map.guardPosts]) assert.ok(!blocked(s.x, s.y));
  for (const g of map.guardPosts) assert.ok(Math.hypot(g.x - map.spawnPoints[0].x, g.y - map.spawnPoints[0].y) < 150, 'guards start with the foxes');
  for (const o of map.objects) {
    for (const c of worldColliders(o.kind, o.x, o.y, o.flipX)) {
      const x = c.x + c.w / 2;
      const y = c.y + c.h / 2;
      assert.ok(!map.terrain.dirt.containsPoint(x, y, T, 0.1), `${o.kind} on a path at ${o.x / T},${o.y / T}`);
      assert.ok(!map.terrain.water.containsPoint(x, y, T), `${o.kind} in water at ${o.x / T},${o.y / T}`);
    }
  }
});

test('every path, both bridges and both yards can be walked to', () => {
  const nav = new NavGrid(world, hb);
  const from = map.spawnPoints[0];
  const places: Record<string, [number, number]> = {
    'west road': [6, 37.4], 'branch road': [27, 17], 'plus square': [38, 7], 'top road': [80, 8], 'west bridge': [94, 9.4], island: [100, 11],
    'south bridge': [102, 15], 'east climb': [95, 25.4], 'south road': [42.8, 62], 'corner lane': [79.7, 63], 'middle yard': [77, 28], 'corner yard': [96, 58],
    'north-west woods': [16, 10.2], 'south woods': [58.5, 57], 'south woods east': [67.5, 55.5], 'east woods': [104.5, 40.5], 'east woods south': [102.5, 47.8], 'pond street': [30, 63.1],
    'maze entrance': [84.8, 14], 'north-west corner': [6, 11], 'behind the big pond': [13, 65.5],
  };
  for (const [name, [x, y]] of Object.entries(places)) {
    const path = nav.findPath(from, { x: x * T, y: y * T });
    const end = path?.at(-1);
    assert.ok(end && Math.hypot(end.x - x * T, end.y - y * T) < 20, `${name} can't be reached`);
  }
});

test('the island can only be reached over its bridges, and the maze only from the top road', () => {
  const nav = (boxes: { x: number; y: number; w: number; h: number }[], drop = false) => {
    const w = buildCollisionWorld(drop ? { ...map, walkableOverrides: [] } : map);
    for (const b of boxes) w.addStatic(b, 'boundary');
    return new NavGrid(w, hb);
  };
  const reaches = (n: NavGrid, x: number, y: number) => {
    const end = n.findPath(map.spawnPoints[0], { x: x * T, y: y * T })?.at(-1);
    return !!end && Math.hypot(end.x - x * T, end.y - y * T) < 20;
  };
  assert.ok(!reaches(nav([], true), 100, 11));
  assert.ok(!reaches(nav([{ x: 79 * T, y: 9.5 * T, w: 11 * T, h: T }]), 76.5, 19.3));
});

test('the island has a tree for two foxes, or an ordinary one in solo games', () => {
  const island = map.objects.filter((o) => fruitOfTree(o.kind) && o.x > 96 * 16 && o.x < 108 * 16 && o.y < 14 * 16);
  assert.equal(island.length, 2);
  assert.equal(island.filter((o) => isGreatTree(o.kind)).length, 1);
  assert.equal(island.filter((o) => isSoloTree(o.kind)).length, 1);
});

test('the trees keep up with the number of foxes', () => {
  const average = FRUIT_COUNT_ODDS.reduce((sum, o) => sum + o.count * o.chance, 0);
  const trees = map.objects.filter((o) => fruitOfTree(o.kind));
  const counts = [1, 2, 3, 4].map((foxes) => {
    const there = trees.filter((o) => treeIsThere(o.kind, foxes));
    const fruit = there.reduce((sum, o) => sum + average + EXTRA_FRUIT[treeHands(o.kind)], 0);
    assert.ok(fruit >= teamGoal(foxes) * 0.95, `${foxes} foxes: ${fruit} fruit for a goal of ${teamGoal(foxes)}`);
    assert.equal(there.filter((o) => treeHands(o.kind) === 2).length, foxes >= 2 ? 4 : 0);
    assert.equal(there.filter((o) => treeHands(o.kind) === 3).length, 0);
    return there.length;
  });
  assert.deepEqual(counts, [13, 16, 22, 28]);
});

test('fruit trees stand clear of each other', () => {
  const trees = map.objects.filter((o) => fruitOfTree(o.kind) && treeIsThere(o.kind, 4));
  for (const a of trees) for (const b of trees) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 4 * T, `${a.kind} and ${b.kind} at ${a.x / T},${a.y / T}`);
});

test('a windmill stands between the corner wall and the square, with room to walk round it', () => {
  const mills = map.objects.filter((o) => o.kind === 'windmill');
  assert.equal(mills.length, 1);
  const [{ x, y }] = mills;
  assert.ok(x > 37 * T && x < 49 * T && y > 23 * T && y < 30 * T, `${x / T},${y / T}`);
  for (const [dx, dy] of [[-24, 0], [24, 0], [0, 10], [0, -22], [-24, -22], [24, -22]]) assert.ok(!blocked(x + dx, y + dy), `blocked at ${dx},${dy}`);
  const near = map.objects.filter((o) => fruitOfTree(o.kind) && Math.hypot(o.x - x, o.y - y) < 4 * T);
  assert.equal(near.length, 0, 'no fruit tree behind the sails');
});
