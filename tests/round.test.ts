import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHEER_SECONDS, GUARD_HOLD_SECONDS, GUARD_COUNT, RESTART_DELAY, ROUND_SECONDS, Round, teamGoal } from '../src/game/Round.ts';

test('the goal is 30 fruit per fox', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(teamGoal), [30, 60, 90, 120, 150]);
});

test('there are two guards, however many foxes play', () => {
  assert.equal(GUARD_COUNT, 2);
});

test('the foxes win exactly once, when the team total reaches the goal', () => {
  const r = new Round();
  assert.equal(r.update(0.1, 59, 2), null);
  assert.equal(r.update(0.1, 60, 2), 'foxes');
  assert.equal(r.update(0.1, 60, 2), null, 'reported once');
  assert.equal(r.outcome, 'foxes');
});

test('the guards win after three minutes; the last step still counts for the foxes', () => {
  assert.equal(ROUND_SECONDS, 180);
  const r = new Round();
  let out = null;
  let t = 0;
  while (!out) {
    out = r.update(0.05, 29, 1);
    t += 0.05;
  }
  assert.equal(out, 'guards');
  assert.ok(Math.abs(t - 180) < 0.1, `${t}`);
  assert.equal(r.secondsLeft, 0);
  const close = new Round();
  close.elapsed = 179.99;
  assert.equal(close.update(0.05, 30, 1), 'foxes');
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
  assert.equal(r.acceptsInput, false, 'the foxes are still cheering');
  r.update(CHEER_SECONDS - RESTART_DELAY, 50, 1);
  assert.equal(r.acceptsInput, true);
  r.restart();
  assert.equal(r.over, false);
  assert.equal(r.acceptsInput, false);
  assert.equal(r.secondsLeft, 180);
  r.update(ROUND_SECONDS, 0, 1);
  assert.equal(r.outcome, 'guards');
  r.update(RESTART_DELAY, 0, 1);
  assert.equal(r.acceptsInput, true, 'no cheering after a loss');
});
