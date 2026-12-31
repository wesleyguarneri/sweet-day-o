import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOrchardMap } from '../src/world/OrchardLayout.ts';
import { buildCollisionWorld } from '../src/world/worldCollision.ts';
import { PIP } from '../src/characters/characterDefs.ts';
import { worldColliders } from '../src/world/objectCatalog.ts';

const map = buildOrchardMap();
const world = buildCollisionWorld(map);
const hb = PIP.motor.hitbox;
const box = (x: number, y: number) => ({ x: x + hb.x, y: y + hb.y, w: hb.w, h: hb.h });

test('map size is within the 80-120 x 60-90 tile brief', () => {
  assert.ok(map.widthTiles >= 80 && map.widthTiles <= 120);
  assert.ok(map.heightTiles >= 60 && map.heightTiles <= 90);
});

test('deterministic: two builds are identical', () => {
  const again = buildOrchardMap();
  assert.equal(again.objects.length, map.objects.length);
  assert.deepEqual(again.objects.slice(0, 50), map.objects.slice(0, 50));
});

test('every obstacle type is present', () => {
  const kinds = new Set(map.objects.map((o) => o.kind));
  for (const k of ['tree_apple', 'tree_cherry', 'tree_pear', 'tree_peach', 'tree_orange', 'tree_pine', 'rock_large', 'rock_small', 'barn', 'cottage_red', 'windmill', 'well', 'bush', 'log']) {
    assert.ok(kinds.has(k as never), `missing ${k}`);
  }
  assert.ok(map.objects.some((o) => o.kind.startsWith('fence_')));
  assert.ok(map.objects.filter((o) => o.kind.startsWith('tree_')).length > 80);
});

test('spawn points are free', () => {
  for (const s of map.spawnPoints) assert.ok(!world.isBlocked(box(s.x, s.y)), `spawn ${s.x},${s.y} blocked`);
});

test('no solid object sits on a path or in water', () => {
  for (const o of map.objects) {
    if (o.kind.startsWith('fence_') || o.kind.startsWith('dock')) continue;
    for (const c of worldColliders(o.kind, o.x, o.y, o.flipX)) {
      const cx = c.x + c.w / 2;
      const cy = c.y + c.h / 2;
      assert.ok(!map.terrain.dirt.containsPoint(cx, cy, map.tileSize, 0.1), `${o.kind} on dirt at ${o.x},${o.y}`);
      assert.ok(!map.terrain.water.containsPoint(cx, cy, map.tileSize, 0), `${o.kind} in water at ${o.x},${o.y}`);
    }
  }
});

test('every region is reachable on foot from the spawn', () => {
  const step = 4;
  const W = Math.floor((map.widthTiles * map.tileSize) / step);
  const H = Math.floor((map.heightTiles * map.tileSize) / step);
  const seen = new Uint8Array(W * H);
  const s = map.spawnPoints[0];
  const queue = [Math.round(s.y / step) * W + Math.round(s.x / step)];
  seen[queue[0]] = 1;
  while (queue.length) {
    const i = queue.pop()!;
    const x = i % W;
    const y = (i / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (seen[j]) continue;
      seen[j] = 1;
      if (world.isBlocked(box(nx * step, ny * step))) continue;
      seen[j] = 2;
      queue.push(j);
    }
  }
  const reachable = (px: number, py: number, r = 24) => {
    for (let y = py - r; y <= py + r; y += step)
      for (let x = px - r; x <= px + r; x += step) if (seen[Math.round(y / step) * W + Math.round(x / step)] === 2) return true;
    return false;
  };
  // Approximate interior points of every area (centres can hold props).
  const spots: Record<string, [number, number]> = {
    'apple orchard lane': [20, 17.4], 'farmyard': [45, 16.5], 'vegetable garden': [57.5, 11.5], 'cherry grove': [76, 15.5],
    'woodlot': [15, 36], "keeper's hut": [80, 36.5], 'flower garden': [86, 41.3], 'dock end': [22, 52.5],
    'meadow': [47, 56], 'peach rows': [72, 57.8], 'orange rows': [83.7, 57.8], 'little pond shore': [54, 61.5],
  };
  for (const [name, [tx, ty]] of Object.entries(spots)) {
    assert.ok(reachable(tx * map.tileSize, ty * map.tileSize), `${name} unreachable`);
  }
  // The solid forest band must be unreachable.
  assert.ok(!reachable(8, 8, 4));
});
