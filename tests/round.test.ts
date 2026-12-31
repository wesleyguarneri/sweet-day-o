import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESTART_DELAY, Round, teamGoal } from '../src/game/Round.ts';

test('the goal is 50 fruit per fox', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(teamGoal), [50, 100, 150, 200, 250]);
});

test('a round is won exactly once, when the team total reaches the goal', () => {
  const r = new Round();
  assert.equal(r.update(0.1, 49, 1), false);
  assert.equal(r.won, false);
  assert.equal(r.update(0.1, 50, 1), true);
  assert.equal(r.won, true);
  assert.equal(r.update(0.1, 50, 1), false, 'reported once');
});

test('a fox joining before the win raises the goal', () => {
  const r = new Round();
  r.update(0.1, 49, 1);
  assert.equal(r.update(0.1, 50, 2), false);
  assert.equal(r.update(0.1, 99, 2), false);
  assert.equal(r.update(0.1, 100, 2), true);
});

test('restart is accepted only after a short delay, and starts a fresh round', () => {
  const r = new Round();
  r.update(0.1, 50, 1);
  assert.equal(r.acceptsRestart, false);
  r.update(RESTART_DELAY, 50, 1);
  assert.equal(r.acceptsRestart, true);
  r.restart();
  assert.equal(r.won, false);
  assert.equal(r.acceptsRestart, false);
  assert.equal(r.update(0.1, 0, 1), false);
  assert.equal(r.update(0.1, 50, 1), true, 'can be won again');
});
