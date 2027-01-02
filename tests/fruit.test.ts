import { CollisionWorld } from '../src/collision/CollisionWorld.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FruitTreeState } from '../src/fruit/FruitTreeState.ts';
import { FRUIT_COUNT_ODDS, FRUIT_PER_GREAT_TREE, FRUIT_PER_TREE, FRUIT_TUNING, EXTRA_FRUIT, FRUIT_PER_TRIPLE_TREE, treeHands, fruitOfTree, fruitSpots, TREES_BY_FOXES, isGreatTree, isSoloTree, rollFruitCount } from '../src/fruit/fruitCatalog.ts';
import { sideSpot } from '../src/fruit/treeSides.ts';
import { findLandingSpot, landingSpots } from '../src/fruit/landing.ts';
import { Rng } from '../src/world/rng.ts';
import { MAPS, type MapId } from '../src/world/maps.ts';
import { buildCollisionWorld } from '../src/world/worldCollision.ts';
import { PIP } from '../src/characters/characterDefs.ts';
import { objectDef } from '../src/world/objectCatalog.ts';

const rnd = () => { const r = new Rng(42); return () => r.next(); };

test('every tree has room for five fruit, in the canopy and not covering each other', () => {
  const spots = fruitSpots();
  assert.equal(FRUIT_PER_TREE, 5);
  assert.equal(spots.length, 5);
  for (const s of spots) assert.ok(s.y < -10 && Math.abs(s.x) <= 14);
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 9)));
});

test('a great tree has room for its ten fruit', () => {
  const spots = fruitSpots(2);
  assert.equal(spots.length, FRUIT_PER_GREAT_TREE);
  assert.equal(Math.max(...FRUIT_COUNT_ODDS.map((o) => o.count)) + EXTRA_FRUIT[2], FRUIT_PER_GREAT_TREE);
  for (const s of spots) assert.ok(s.y < -30 && Math.abs(s.x) <= 30);
  spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 12)));
});

test('one shake drops everything, respects cooldown and maxDrops', () => {
  const t = new FruitTreeState(5);
  const r = rnd();
  const first = t.shake(r, 2);
  assert.equal(first.length, 2, 'maxDrops caps the drop');
  assert.equal(new Set(first).size, 2, 'distinct spots');
  assert.deepEqual(t.shake(r), [], 'cooldown');
  t.update(FRUIT_TUNING.shakeCooldown);
  assert.equal(t.shake(r).length, 3);
  assert.equal(t.hangingCount, 0);
});

test('a bare tree drops nothing; fruit regrows after 30 seconds', () => {
  const t = new FruitTreeState(4);
  const r = rnd();
  for (let i = 0; i < 4; i++) {
    t.shake(r);
    t.update(FRUIT_TUNING.shakeCooldown);
  }
  assert.equal(t.hangingCount, 0);
  assert.deepEqual(t.shake(r), []);
  assert.equal(FRUIT_TUNING.regrowSeconds, 30);
  // Just before the first fruit is due.
  t.update(FRUIT_TUNING.regrowSeconds - FRUIT_TUNING.shakeCooldown * 5 - 0.1);
  assert.equal(t.hangingCount, 0, 'nothing regrows early');
  let regrown = 0;
  for (let s = 0; s < FRUIT_TUNING.shakeCooldown * 5 + 0.3; s += 0.1) regrown += t.update(0.1).length;
  assert.equal(regrown, 4);
  assert.equal(t.hangingCount, 4);
});

test('trees bear 3 fruit commonly, 4 uncommonly and 5 rarely', () => {
  assert.ok(Math.abs(FRUIT_COUNT_ODDS.reduce((n, o) => n + o.chance, 0) - 1) < 1e-9);
  const r = rnd();
  const seen: Record<number, number> = {};
  for (let i = 0; i < 10_000; i++) {
    const n = rollFruitCount(r());
    seen[n] = (seen[n] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(seen), ['3', '4', '5']);
  assert.ok(Math.abs(seen[3] - 6000) < 300 && Math.abs(seen[4] - 3000) < 300 && Math.abs(seen[5] - 1000) < 200, JSON.stringify(seen));
  assert.equal(rollFruitCount(0.9999999), 5);
});

test('a filled tree has that many fruit in varying spots, can be shaken at once, and regrows no more', () => {
  const t = new FruitTreeState(FRUIT_PER_TREE);
  const r = rnd();
  const used = new Set<number>();
  for (let round = 0; round < 40; round++) {
    t.fill(3, r);
    assert.equal(t.hangingCount, 3);
    assert.ok(t.canShake);
    t.spots.forEach((s, i) => s.hanging && used.add(i));
    t.shake(r);
    assert.equal(t.hangingCount, 0);
    t.update(FRUIT_TUNING.regrowSeconds);
    assert.equal(t.hangingCount, 3);
  }
  assert.equal(used.size, FRUIT_PER_TREE);
  t.fill(0, r);
  assert.equal(t.update(FRUIT_TUNING.regrowSeconds * 2).length, 0);
});

for (const id of Object.keys(MAPS) as MapId[]) {
  const map = MAPS[id].build();
  const world = buildCollisionWorld(map);
  const hb = PIP.motor.hitbox;
  const trees = map.objects.filter((o) => fruitOfTree(o.kind));
  /** Put the trees of a round with this kind of tree in it on the map, with as many others as possible. */
  const showWith = (kind: (typeof trees)[number]['kind']) => {
    const foxes = isSoloTree(kind) ? 1 : kind.startsWith('duo_') ? 2 : 4;
    for (const tag of Object.keys(TREES_BY_FOXES) as (keyof typeof TREES_BY_FOXES)[]) world.setPresent(tag, TREES_BY_FOXES[tag](foxes));
  };

  test(`${id}: the map has the right number of fruit trees, with every kind among them`, () => {
    assert.equal(trees.length, id === 'orchard' ? 15 : 31);
    const kinds = new Set(trees.map((t) => fruitOfTree(t.kind)));
    assert.deepEqual([...kinds].sort(), ['apple', 'cherry', 'orange', 'peach', 'pear']);
  });

  // Flood-fill where a character can stand, from player 1's spawn.
  const STEP = 2;
  const GW = Math.floor((map.widthTiles * map.tileSize) / STEP);
  const GH = Math.floor((map.heightTiles * map.tileSize) / STEP);
  const reach = new Uint8Array(GW * GH);
  {
    const s = map.spawnPoints[0];
    const start = Math.round(s.y / STEP) * GW + Math.round(s.x / STEP);
    const q = [start];
    reach[start] = 2;
    while (q.length) {
      const i = q.pop()!;
      const x = i % GW, y = (i / GW) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue;
        const j = ny * GW + nx;
        if (reach[j]) continue;
        reach[j] = 1;
        if (world.isBlocked({ x: nx * STEP + hb.x, y: ny * STEP + hb.y, w: hb.w, h: hb.h })) continue;
        reach[j] = 2;
        q.push(j);
      }
    }
  }
  const canReach = (x: number, y: number, r: number) => {
    for (let yy = y - r; yy <= y + r; yy += STEP)
      for (let xx = x - r; xx <= x + r; xx += STEP) {
        if (Math.hypot(xx - x, yy - y) > r) continue;
        if (reach[Math.round(yy / STEP) * GW + Math.round(xx / STEP)] === 2) return true;
      }
    return false;
  };

  test(`${id}: every fruit tree can be reached close enough to shake it`, () => {
    for (const t of trees) {
      const c = objectDef(t.kind).colliders[0];
      const trunk = { x: t.x + c.x + c.w / 2, y: t.y + c.y + c.h / 2 };
      assert.ok(canReach(trunk.x, trunk.y, FRUIT_TUNING.shakeReach - 1), `${t.kind} at ${t.x},${t.y} cannot be shaken`);
    }
  });

  test(`${id}: a fox can brace against every fruit tree, and against both sides of a great one`, () => {
    for (const t of trees) {
      showWith(t.kind);
      const c = objectDef(t.kind).colliders[0];
      const tree = { x: t.x, y: t.y, trunk: { x: t.x + c.x + c.w / 2, y: t.y + c.y + c.h / 2 }, halfWidth: c.w / 2, hands: treeHands(t.kind) };
      const sides = (treeHands(t.kind) === 3 ? ([-1, 0, 1] as const) : ([-1, 1] as const)).filter((side) => {
        const at = sideSpot(tree, side);
        return !world.isBlocked({ x: at.x + hb.x, y: at.y + hb.y, w: hb.w, h: hb.h }) && canReach(at.x, at.y, 2);
      });
      assert.ok(sides.length >= treeHands(t.kind), `${t.kind} at ${t.x / 16},${t.y / 16}: ${sides.length} sides`);
      const reach = isGreatTree(t.kind) ? FRUIT_TUNING.greatShakeReach : FRUIT_TUNING.shakeReach;
      assert.ok(Math.hypot(sideSpot(tree, 1).x - tree.trunk.x, sideSpot(tree, 1).y - tree.trunk.y) < reach - 4);
    }
  });

  test(`${id}: every landing spot is free, in front of/beside the trunk, and collectible`, () => {
    const r = rnd();
    for (const t of trees) {
      showWith(t.kind);
      const c = objectDef(t.kind).colliders[0];
      const trunk = { x: t.x + c.x + c.w / 2, y: t.y + c.y + c.h / 2 };
      let found = 0;
      const great = isGreatTree(t.kind);
      for (let k = 0; k < 12; k++) {
        const spot = great
          ? findLandingSpot(world, hb, trunk.x, trunk.y, r, [], [], 0, 60, FRUIT_TUNING.greatLandingMin, FRUIT_TUNING.greatLandingMax)
          : findLandingSpot(world, hb, trunk.x, trunk.y, r);
        if (!spot) continue;
        found++;
        assert.ok(!world.isBlocked({ x: spot.x + hb.x, y: spot.y + hb.y, w: hb.w, h: hb.h }), 'landing blocked');
        assert.ok(spot.y >= trunk.y - (great ? FRUIT_TUNING.greatLandingMax : FRUIT_TUNING.landingMax) * 0.75 * 0.18, `behind trunk: ${spot.y} vs ${trunk.y}`);
        assert.ok(canReach(spot.x, spot.y, FRUIT_TUNING.pickupRadius - 1), `${t.kind} at ${t.x},${t.y}: fruit at ${spot.x},${spot.y} uncollectible`);
      }
      assert.ok(found >= 10, `${t.kind} at ${t.x},${t.y}: only ${found}/12 landings found`);
    }
  });

  test(`${id}: fruit avoids landing at a fox's feet when there is room elsewhere`, () => {
    const r = rnd();
    let near = 0;
    let total = 0;
    for (const t of trees) {
      showWith(t.kind);
      const c = objectDef(t.kind).colliders[0];
      const trunk = { x: t.x + c.x + c.w / 2, y: t.y + c.y + c.h / 2 };
      const fox = { x: trunk.x, y: trunk.y + 9 }; // the shaker, right in front of the trunk
      for (let k = 0; k < 6; k++) {
        const spot = findLandingSpot(world, hb, trunk.x, trunk.y, r, [], [fox], FRUIT_TUNING.landingClearance);
        if (!spot) continue;
        total++;
        if (Math.hypot(spot.x - fox.x, spot.y - fox.y) < FRUIT_TUNING.landingClearance) near++;
      }
    }
    assert.ok(total > trees.length * 5);
    assert.ok(near / total < 0.01, `${near}/${total} landed at the shaker's feet`);
    assert.ok(FRUIT_TUNING.landingClearance > FRUIT_TUNING.pickupRadius);
  });
}

test('a triple tree has room for its fifteen fruit, none covering another', () => {
  const spots = fruitSpots(3);
  assert.equal(spots.length, FRUIT_PER_TRIPLE_TREE);
  assert.equal(FRUIT_PER_TRIPLE_TREE, FRUIT_PER_TREE + EXTRA_FRUIT[3]);
  for (const a of spots) for (const b of spots) if (a !== b) assert.ok(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= 11, `${a.x},${a.y} / ${b.x},${b.y}`);
});

test('fruit lands evenly around the trunk, whichever side the shaker is on', () => {
  const world = new CollisionWorld({ x: 0, y: 0, w: 400, h: 400 });
  world.addStatic({ x: 193, y: 194, w: 14, h: 7 }, 'tree');
  const r = rnd();
  const { landingMin: min, landingMax: max } = FRUIT_TUNING;
  for (const count of [3, 4, 5]) {
    for (const fox of [{ x: 187, y: 201 }, { x: 213, y: 201 }]) {
      let left = 0;
      let right = 0;
      for (let n = 0; n < 300; n++) {
        const spots = landingSpots(world, PIP.motor.hitbox, { x: 200, y: 197.5 }, count, r, [], [fox], min, max);
        assert.equal(spots.length, count);
        const l = spots.filter((s) => s.x < 200).length;
        const rr = spots.filter((s) => s.x > 200).length;
        assert.ok(l >= 1 && rr >= 1, 'some on each side every time');
        left += l;
        right += rr;
      }
      assert.ok(Math.abs(left - right) < (left + right) * 0.08, `${count} fruit, fox at ${fox.x}: ${left} left, ${right} right`);
    }
  }
});
