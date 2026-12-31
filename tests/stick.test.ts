import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickZoom } from '../src/camera/cameraMath.ts';
import { VIEW } from '../src/config/gameConfig.ts';
import { readStick } from '../src/input/stick.ts';

test('touch stick: small wobbles do nothing, a good push gives full speed', () => {
  assert.deepEqual(readStick(3, 2, 45).move, { x: 0, y: 0 });
  const right = readStick(40, 0, 45).move;
  assert.ok(Math.abs(right.x - 1) < 1e-9 && right.y === 0);
  const half = readStick(0, -18, 45).move;
  assert.ok(half.y < -0.2 && half.y > -0.8);
});

test('touch stick: the knob stays on the stick, however far the finger goes', () => {
  const { move, knob } = readStick(300, -400, 45);
  assert.ok(Math.abs(Math.hypot(knob.x, knob.y) - 45) < 1e-9);
  assert.ok(Math.abs(move.x - 0.6) < 1e-9 && Math.abs(move.y + 0.8) < 1e-9);
});

test('phones never zoom out too far to see', () => {
  for (const [w, h] of [[390, 844], [844, 390], [320, 568], [640, 360]]) assert.equal(pickZoom(w, h, VIEW.touchMinZoom), 2);
  assert.equal(pickZoom(390, 844), 1);
});
