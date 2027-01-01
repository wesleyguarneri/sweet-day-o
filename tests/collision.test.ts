import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../src/collision/CollisionWorld.ts';

const world = () => {
  const w = new CollisionWorld({ x: 0, y: 0, w: 200, h: 200 });
  w.addStatic({ x: 100, y: 0, w: 20, h: 200 }, 'building'); // a wall
  return w;
};

test('blocks movement into a solid and rests flush against it', () => {
  const w = world();
  const box = { x: 80, y: 50, w: 10, h: 6 };
  const r = w.move(box, 30, 0);
  assert.ok(r.blockedX);
  assert.ok(Math.abs(box.x + r.dx + box.w - 100) < 0.01, `ended at ${box.x + r.dx}`);
});

test('slides along a wall when moving diagonally', () => {
  const w = world();
  const box = { x: 89, y: 50, w: 10, h: 6 };
  const r = w.move(box, 5, 5);
  assert.ok(r.blockedX);
  assert.equal(r.dy, 5);
});

test('cannot leave the world bounds', () => {
  const w = world();
  const r = w.move({ x: 2, y: 2, w: 10, h: 6 }, -10, -10);
  assert.ok(Math.abs(r.dx + 2) < 0.01 && Math.abs(r.dy + 2) < 0.01);
});

test('point fields block, walkable overrides cancel them', () => {
  const w = new CollisionWorld({ x: 0, y: 0, w: 200, h: 200 });
  w.addField((x) => x > 50); // "water" to the right of x=50
  assert.ok(w.isBlocked({ x: 45, y: 10, w: 10, h: 6 }));
  assert.ok(!w.isBlocked({ x: 30, y: 10, w: 10, h: 6 }));
  w.addWalkableOverride({ x: 40, y: 0, w: 40, h: 40 }); // a dock
  assert.ok(!w.isBlocked({ x: 45, y: 10, w: 10, h: 6 }));
  assert.ok(w.isBlocked({ x: 75, y: 10, w: 10, h: 6 }));
});

test('corner nudge slides around the edge of an obstacle', () => {
  const w = new CollisionWorld({ x: 0, y: 0, w: 200, h: 200 });
  w.addStatic({ x: 50, y: 50, w: 10, h: 10 }, 'rock');
  // Box overlaps the rock's top edge by 2px vertically: walking right should
  // nudge it up and around instead of stopping dead.
  let box = { x: 30, y: 42, w: 10, h: 10 };
  for (let i = 0; i < 40; i++) {
    const r = w.move(box, 1.5, 0);
    box = { ...box, x: box.x + r.dx, y: box.y + r.dy };
  }
  assert.ok(box.x > 60, `got stuck at x=${box.x}`);
});

test('solids with a tag can be taken away and put back', () => {
  const w = new CollisionWorld({ x: 0, y: 0, w: 100, h: 100 });
  w.addStatic({ x: 40, y: 40, w: 10, h: 10 }, 'greattree');
  w.addStatic({ x: 60, y: 40, w: 10, h: 10 }, 'tree');
  const at = (x: number) => w.isBlocked({ x, y: 42, w: 4, h: 4 });
  w.setPresent('greattree', false);
  assert.deepEqual([at(42), at(62)], [false, true]);
  w.setPresent('greattree', true);
  assert.deepEqual([at(42), at(62)], [true, true]);
});
