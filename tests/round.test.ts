import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUARD_HOLD_SECONDS, RESTART_DELAY, ROUND_SECONDS, Round, guardCount, teamGoal } from '../src/game/Round.ts';

test('the goal is 50 fruit per fox', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(teamGoal), [50, 100, 150, 200, 250]);
});

test('one guard for 1-2 foxes, two for 3-4, three for 5', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(guardCount), [1, 1, 2, 2, 3]);
});

test('the foxes win exactly once, when the team total reaches the goal', () => {
  const r = new Round();
  assert.equal(r.update(0.1, 99, 2), null);
  assert.equal(r.update(0.1, 100, 2), 'foxes');
  assert.equal(r.update(0.1, 100, 2), null, 'reported once');
  assert.equal(r.outcome, 'foxes');
});

test('the guards win after three minutes; the last step still counts for the foxes', () => {
  assert.equal(ROUND_SECONDS, 180);
  const r = new Round();
  let out = null;
  let t = 0;
  while (!out) {
    out = r.update(0.05, 49, 1);
    t += 0.05;
  }
  assert.equal(out, 'guards');
  assert.ok(Math.abs(t - 180) < 0.1, `${t}`);
  assert.equal(r.secondsLeft, 0);
  const close = new Round();
  close.elapsed = 179.99;
  assert.equal(close.update(0.05, 50, 1), 'foxes');
});

test('guards are held for the first five seconds', () => {
  assert.equal(GUARD_HOLD_SECONDS, 5);
  const r = new Round();
  assert.equal(r.guardHoldLeft, 5);
  r.update(4.9, 0, 1);
  assert.equal(r.guardHoldLeft, 1);
  r.update(0.1, 0, 1);
  assert.equal(r.guardHoldLeft, 0);
});

test('the result screen takes button presses after a short delay; restart is fresh', () => {
  const r = new Round();
  r.update(0.1, 50, 1);
  assert.equal(r.acceptsInput, false);
  r.update(RESTART_DELAY, 50, 1);
  assert.equal(r.acceptsInput, true);
  r.restart();
  assert.equal(r.over, false);
  assert.equal(r.acceptsInput, false);
  assert.equal(r.secondsLeft, 180);
});
