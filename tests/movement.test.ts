import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approach, facingFor, normalizeIntent } from '../src/characters/movement.ts';

test('diagonal intent is normalised to unit length', () => {
  const v = normalizeIntent(1, 1);
  assert.ok(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-9);
  assert.deepEqual(normalizeIntent(0, 0), { x: 0, y: 0 });
  assert.deepEqual(normalizeIntent(0, -1), { x: 0, y: -1 });
});

test('facing follows movement and is stable on diagonals', () => {
  assert.equal(facingFor(1, 0, 'down'), 'right');
  assert.equal(facingFor(-1, 0, 'down'), 'left');
  assert.equal(facingFor(0, -1, 'down'), 'up');
  assert.equal(facingFor(0, 1, 'up'), 'down');
  // diagonal keeps a matching current facing
  assert.equal(facingFor(1, -1, 'up'), 'up');
  assert.equal(facingFor(1, -1, 'right'), 'right');
  // otherwise ties go horizontal
  assert.equal(facingFor(1, 1, 'up'), 'right');
  // no movement keeps current
  assert.equal(facingFor(0, 0, 'left'), 'left');
});

test('approach never overshoots', () => {
  const v = approach({ x: 0, y: 0 }, { x: 100, y: 0 }, 1000, 0.05);
  assert.equal(v.x, 50);
  const w = approach({ x: 90, y: 0 }, { x: 100, y: 0 }, 1000, 0.05);
  assert.equal(w.x, 100);
});
