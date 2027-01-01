import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FruitTreeState } from '../src/fruit/FruitTreeState.ts';
import { FRUIT_COUNT_ODDS, FRUIT_PER_TREE, FRUIT_TUNING, fruitOfTree, fruitSpots, rollFruitCount } from '../src/fruit/fruitCatalog.ts';
import { findLandingSpot } from '../src/fruit/landing.ts';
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

test('shaking drops two fruit, respects cooldown and maxDrops', () => {
  const t = new FruitTreeState(8);
  const r = rnd();
  const first = t.shake(r);
  assert.equal(first.length, FRUIT_TUNING.dropsPerShake);
  assert.equal(new Set(first).size, first.length, 'distinct spots');
  assert.equal(t.hangingCount, 6);
  assert.deepEqual(t.shake(r), [], 'cooldown');
  t.update(FRUIT_TUNING.shakeCooldown);
  assert.equal(t.shake(r, 1).length, 1, 'maxDrops caps the drop');
  t.update(FRUIT_TUNING.shakeCooldown);
  assert.equal(t.shake(r, 0).length, 0);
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
    t.update(FRUIT_TUNING.shakeCooldown);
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

  test(`${id}: the map has the right number of fruit trees, with every kind among them`, () => {
    assert.equal(trees.length, id === 'orchard' ? 15 : 13);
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

  test(`${id}: every landing spot is free, in front of/beside the trunk, and collectible`, () => {
    const r = rnd();
    for (const t of trees) {
      const c = objectDef(t.kind).colliders[0];
      const trunk = { x: t.x + c.x + c.w / 2, y: t.y + c.y + c.h / 2 };
      let found = 0;
      for (let k = 0; k < 12; k++) {
        const spot = findLandingSpot(world, hb, trunk.x, trunk.y, r);
        if (!spot) continue;
        found++;
        assert.ok(!world.isBlocked({ x: spot.x + hb.x, y: spot.y + hb.y, w: hb.w, h: hb.h }), 'landing blocked');
        assert.ok(spot.y >= trunk.y - FRUIT_TUNING.landingMax * 0.75 * 0.18, `behind trunk: ${spot.y} vs ${trunk.y}`);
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
