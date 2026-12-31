import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUP_MARGIN, groupSpread, minGroupZoom, pickGroupZoom, pickZoom } from '../src/camera/cameraMath.ts';
import { applyDeadzone } from '../src/input/deadzone.ts';

test('base zoom is a whole number for common screens', () => {
  assert.equal(pickZoom(1280, 800), 3);
  assert.equal(pickZoom(1920, 1080), 4);
  assert.equal(pickZoom(800, 600), 2);
  assert.equal(minGroupZoom(3), 2);
  assert.equal(minGroupZoom(4), 2);
  assert.equal(minGroupZoom(1), 1);
});

test('a group at the maximum spread always fits on screen at the chosen zoom', () => {
  for (const [w, h] of [[800, 600], [1280, 800], [1366, 768], [1920, 1080], [2560, 1440], [3840, 2160]]) {
    const base = pickZoom(w, h);
    const spread = groupSpread(w, h, base);
    for (const current of [base, minGroupZoom(base)]) {
      for (const f of [0, 0.25, 0.5, 0.75, 1]) {
        const z = pickGroupZoom(spread.w * f, spread.h * f, w, h, base, current);
        assert.ok(Number.isInteger(z) && z <= base && z >= minGroupZoom(base));
        assert.ok(spread.w * f + GROUP_MARGIN.x * 2 <= w / z + 1e-9, `${w}x${h} f=${f}: width does not fit at zoom ${z}`);
        assert.ok(spread.h * f + GROUP_MARGIN.top + GROUP_MARGIN.bottom <= h / z + 1e-9, `${w}x${h} f=${f}: height does not fit at zoom ${z}`);
      }
    }
  }
});

test('zoom hysteresis: no flicker at the threshold', () => {
  const [w, h, base] = [1280, 800, 3];
  // Span exactly at the zoom-3 limit: from zoom 3 we must already go out
  // (stay slack), and from zoom 2 we must not come back in.
  const spanW = w / 3 - GROUP_MARGIN.x * 2;
  assert.equal(pickGroupZoom(spanW, 10, w, h, base, 3), 2);
  assert.equal(pickGroupZoom(spanW, 10, w, h, base, 2), 2);
  assert.equal(pickGroupZoom(spanW - 50, 10, w, h, base, 2), 3, 'comes back in with room to spare');
});

test('gamepad deadzone', () => {
  assert.deepEqual(applyDeadzone(0.1, 0.1), { x: 0, y: 0 });
  const full = applyDeadzone(1, 0);
  assert.equal(full.x, 1);
  const diag = applyDeadzone(0.7071, 0.7071);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-3);
});
