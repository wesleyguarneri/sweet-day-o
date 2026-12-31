import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScenicPath } from '../src/camera/scenicPath.ts';

const stops = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }];

test('the tour passes through every stop and loops', () => {
  const p = new ScenicPath(stops);
  for (const s of stops) {
    let best = Infinity;
    for (let d = 0; d < p.length; d += 1) {
      const q = p.pointAt(d);
      best = Math.min(best, Math.hypot(q.x - s.x, q.y - s.y));
    }
    assert.ok(best < 1, `missed ${s.x},${s.y} by ${best}`);
  }
  assert.deepEqual(p.pointAt(0), stops[0]);
  const end = p.pointAt(p.length - 0.01);
  assert.ok(Math.hypot(end.x, end.y) < 0.1, 'no jump at the seam');
  const wrapped = p.pointAt(p.length + 50);
  const plain = p.pointAt(50);
  assert.ok(Math.hypot(wrapped.x - plain.x, wrapped.y - plain.y) < 1e-6);
});

test('the tour moves at an even speed', () => {
  const p = new ScenicPath(stops);
  for (let d = 0; d < p.length * 2; d += 1) {
    const a = p.pointAt(d);
    const b = p.pointAt(d + 1);
    const step = Math.hypot(b.x - a.x, b.y - a.y);
    assert.ok(step > 0.97 && step < 1.0001, `step ${step} at ${d}`);
  }
});
