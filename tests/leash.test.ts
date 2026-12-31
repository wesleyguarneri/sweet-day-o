import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipAxis, clipToLeash, leashRect } from '../src/players/groupLeash.ts';
import { CollisionWorld } from '../src/collision/CollisionWorld.ts';
import { CharacterMotor } from '../src/characters/CharacterMotor.ts';
import { PIP } from '../src/characters/characterDefs.ts';

test('no leash when alone', () => {
  assert.equal(leashRect([], { w: 100, h: 50 }), null);
});

test('leash rect keeps the whole group within the spread', () => {
  const r = leashRect([{ x: 100, y: 100 }, { x: 160, y: 120 }], { w: 100, h: 50 })!;
  assert.deepEqual(r, { x: 60, y: 70, w: 140, h: 80 }); // x ∈ [160-100, 100+100], y ∈ [120-50, 100+50]
});

test('clipAxis: inside, outside-moving-in, outside-moving-out', () => {
  assert.equal(clipAxis(5, 10, 0, 10), 5);
  assert.equal(clipAxis(5, -10, 0, 10), -5);
  assert.equal(clipAxis(15, 3, 0, 10), 0); // outside, moving further out → blocked
  assert.equal(clipAxis(15, -3, 0, 10), -3); // outside, moving back → allowed
  assert.equal(clipAxis(-5, 30, 0, 10), 15); // never past the far side
  assert.deepEqual(clipToLeash(1, 1, 5, 5, null), { x: 5, y: 5 });
});

test('two motors walking apart never exceed the spread', () => {
  const world = new CollisionWorld({ x: 0, y: 0, w: 4000, h: 4000 });
  const spread = { w: 200, h: 120 };
  const a = new CharacterMotor(world, PIP.motor, 2000, 2000);
  const b = new CharacterMotor(world, PIP.motor, 2010, 2000);
  for (let i = 0; i < 600; i++) {
    a.step(-1, -1, 1 / 60, leashRect([{ x: b.x, y: b.y }], spread));
    b.step(1, 1, 1 / 60, leashRect([{ x: a.x, y: a.y }], spread));
    assert.ok(Math.abs(a.x - b.x) <= spread.w + 1e-6 && Math.abs(a.y - b.y) <= spread.h + 1e-6, `spread exceeded at step ${i}`);
  }
  assert.ok(Math.abs(Math.abs(a.x - b.x) - spread.w) < 1, 'should reach the limit');
  assert.equal(a.moving, false, 'pushing against the leash counts as standing still');
});

test('a player outside the leash can walk back in but walls still block', () => {
  const world = new CollisionWorld({ x: 0, y: 0, w: 4000, h: 4000 });
  world.addStatic({ x: 1950, y: 1900, w: 10, h: 200 }, 'building');
  const m = new CharacterMotor(world, PIP.motor, 1900, 2000);
  const leash = { x: 2000, y: 1950, w: 100, h: 100 }; // m is left of it
  for (let i = 0; i < 120; i++) m.step(1, 0, 1 / 60, leash);
  assert.ok(m.x < 1950 - 4.9 && m.x > 1940, `wall must still block (x=${m.x})`);
  const n = new CharacterMotor(world, PIP.motor, 1900, 2000);
  for (let i = 0; i < 30; i++) n.step(-1, 0, 1 / 60, leash);
  assert.equal(n.x, 1900, 'moving further away is refused');
});

test('collision limit also stops corner nudges from escaping the leash', () => {
  const world = new CollisionWorld({ x: 0, y: 0, w: 400, h: 400 });
  world.addStatic({ x: 100, y: 100, w: 10, h: 10 }, 'rock');
  const limit = { x: 0, y: 97, w: 400, h: 100 }; // box may not go above y=97
  let box = { x: 80, y: 97, w: 10, h: 6 }; // 3px overlap with the rock's top → would nudge up
  for (let i = 0; i < 40; i++) {
    const r = world.move(box, 1.5, 0, limit);
    box = { ...box, x: box.x + r.dx, y: box.y + r.dy };
    assert.ok(box.y >= 97, 'nudged outside the limit');
  }
});
