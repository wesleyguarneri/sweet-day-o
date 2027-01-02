import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CollisionWorld } from '../src/collision/CollisionWorld.ts';
import { CharacterMotor } from '../src/characters/CharacterMotor.ts';
import { PIP } from '../src/characters/characterDefs.ts';

const open = () => new CollisionWorld({ x: 0, y: 0, w: 5000, h: 5000 });

function run(ix: number, iy: number, seconds: number, fps: number) {
  const m = new CharacterMotor(open(), PIP.motor, 2500, 2500);
  const dt = 1 / fps;
  for (let t = 0; t < seconds; t += dt) m.step(ix, iy, dt);
  return m;
}

test('diagonal movement is not faster than straight movement', () => {
  const straight = run(1, 0, 2, 60);
  const diag = run(1, 1, 2, 60);
  const ds = Math.hypot(straight.x - 2500, straight.y - 2500);
  const dd = Math.hypot(diag.x - 2500, diag.y - 2500);
  assert.ok(Math.abs(ds - dd) < 0.5, `straight ${ds} vs diagonal ${dd}`);
});

test('distance travelled is frame-rate independent', () => {
  const a = run(0, -1, 2, 30);
  const b = run(0, -1, 2, 144);
  assert.ok(Math.abs(a.y - b.y) < 2, `30fps ${a.y} vs 144fps ${b.y}`);
  assert.ok(Math.abs(2500 - b.y - PIP.motor.speed * 2) < 6);
});

test('stops and reports idle when blocked or released', () => {
  const w = open();
  w.addStatic({ x: 2510, y: 2400, w: 20, h: 200 }, 'building');
  const m = new CharacterMotor(w, PIP.motor, 2500, 2500);
  for (let i = 0; i < 60; i++) m.step(1, 0, 1 / 60);
  assert.equal(m.facing, 'right');
  assert.equal(m.moving, false);
  for (let i = 0; i < 30; i++) m.step(0, 0, 1 / 60);
  assert.equal(m.vx, 0);
  assert.equal(m.moving, false);
});

test('8 directions all move and face sensibly', () => {
  const dirs: [number, number, string[]][] = [
    [0, -1, ['up']], [0, 1, ['down']], [-1, 0, ['left']], [1, 0, ['right']],
    [1, -1, ['up-right']], [-1, -1, ['up-left']], [1, 1, ['down-right']], [-1, 1, ['down-left']],
  ];
  for (const [x, y, faces] of dirs) {
    const m = run(x, y, 0.5, 60);
    assert.ok(Math.sign(m.x - 2500) === Math.sign(x) && Math.sign(m.y - 2500) === Math.sign(y));
    assert.ok(faces.includes(m.facing), `${x},${y} → ${m.facing}`);
    assert.ok(m.moving);
  }
});

test('letting go of two keys a moment apart keeps the diagonal; walking on straightens up', () => {
  const m = new CharacterMotor(new CollisionWorld({ x: 0, y: 0, w: 500, h: 500 }), PIP.motor, 200, 200);
  const run = (x: number, y: number, frames: number) => {
    for (let i = 0; i < frames; i++) m.step(x, y, 1 / 60);
  };
  run(1, 1, 10);
  run(1, 0, 3);
  run(0, 0, 10);
  assert.equal(m.facing, 'down-right');
  run(1, 0, 8);
  assert.equal(m.facing, 'right');
  run(-1, 0, 1);
  assert.equal(m.facing, 'left', 'every other turn is immediate');
});
