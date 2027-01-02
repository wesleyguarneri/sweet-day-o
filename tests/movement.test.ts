import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTIONS, approach, facingFor, normalizeIntent } from '../src/characters/movement.ts';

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
  for (const [x, y, d] of [[1, 1, 'down-right'], [-1, 1, 'down-left'], [1, -1, 'up-right'], [-1, -1, 'up-left']] as const) {
    for (const from of DIRECTIONS) assert.equal(facingFor(x, y, from), d, `${from} → ${d}`);
  }
  // A stick held halfway between two facings keeps the one it has.
  const half = [Math.cos(Math.PI / 8), Math.sin(Math.PI / 8)] as const;
  assert.equal(facingFor(...half, 'right'), 'right');
  assert.equal(facingFor(...half, 'down-right'), 'down-right');
  assert.equal(facingFor(Math.cos(-3.1), Math.sin(-3.1), 'left'), 'left', 'also across the seam');
  assert.equal(facingFor(0, 0, 'left'), 'left');
});

test('approach never overshoots', () => {
  const v = approach({ x: 0, y: 0 }, { x: 100, y: 0 }, 1000, 0.05);
  assert.equal(v.x, 50);
  const w = approach({ x: 90, y: 0 }, { x: 100, y: 0 }, 1000, 0.05);
  assert.equal(w.x, 100);
});
