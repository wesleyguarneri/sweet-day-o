import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edgeMarker } from '../src/ui/edgeMarker.ts';

const view = { x: 100, y: 100, w: 200, h: 100 };
const insets = { left: 10, right: 20, top: 30, bottom: 10 };

test('nothing to point at while it is in view', () => {
  for (const p of [{ x: 200, y: 150 }, { x: 100, y: 100 }, { x: 300, y: 200 }]) assert.equal(edgeMarker(view, insets, p), null);
});

test('the marker stays inside the free area and points the right way', () => {
  const cases: [number, number, number, number][] = [
    [900, 160, 1, 0], [-900, 160, -1, 0], [195, -900, 0, -1], [195, 900, 0, 1],
    [900, 865, 1, 1], [-900, -935, -1, -1], [900, -545, 1, -1], [-900, 1255, -1, 1],
  ];
  for (const [x, y, dx, dy] of cases) {
    const m = edgeMarker(view, insets, { x, y });
    assert.ok(m);
    assert.deepEqual([m.dx + 0, m.dy + 0], [dx, dy], `${x},${y}`);
    assert.ok(m.x >= 110 - 1e-6 && m.x <= 280 + 1e-6 && m.y >= 130 - 1e-6 && m.y <= 190 + 1e-6, `${m.x},${m.y}`);
  }
});
