import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterMotor } from '../src/characters/CharacterMotor.ts';
import { PIP } from '../src/characters/characterDefs.ts';
import { CollisionWorld } from '../src/collision/CollisionWorld.ts';
import { SPEED_STAGES, basketLevel, carrySpeed, keepAfterDrop, tiredLevel, speedStage } from '../src/game/carrySpeed.ts';
import { GUARD_TUNING } from '../src/guards/guardTuning.ts';

test('foxes have four speeds, slower the more they carry', () => {
  assert.equal(SPEED_STAGES.length, 4);
  assert.deepEqual([0, 9, 10, 24, 25, 39, 40, 150].map(speedStage), [0, 0, 1, 1, 2, 2, 3, 3]);
  const scales = SPEED_STAGES.map((s) => s.scale);
  assert.deepEqual(scales, [...scales].sort((a, b) => b - a));
  assert.equal(new Set(scales).size, 4);
});

test('a fully loaded fox still outruns a guard, unless it dashes', () => {
  const slowest = PIP.motor.speed * carrySpeed(1000);
  assert.ok(slowest > GUARD_TUNING.chaseSpeed && slowest < GUARD_TUNING.dashSpeed);
});

test('the load changes how far a fox really gets', () => {
  const run = (carried: number) => {
    const m = new CharacterMotor(new CollisionWorld({ x: 0, y: 0, w: 5000, h: 5000 }), PIP.motor, 100, 100);
    m.speedScale = carrySpeed(carried);
    for (let i = 0; i < 120; i++) m.step(1, 0, 1 / 60);
    return m.x - 100;
  };
  assert.ok(Math.abs(run(0) / run(40) - SPEED_STAGES[0].scale / SPEED_STAGES[3].scale) < 0.02);
});

test('the basket looks fuller exactly when the fox gets slower', () => {
  assert.deepEqual([0, 1, 9, 10, 24, 25, 39, 40, 150].map(basketLevel), [0, 1, 1, 2, 2, 3, 3, 4, 4]);
});

test('each drop brings a loaded fox to exactly the next faster speed; an unloaded one loses a single fruit', () => {
  assert.deepEqual([0, 1, 9, 10, 24, 25, 39, 40, 150].map(keepAfterDrop), [0, 0, 8, 9, 9, 24, 24, 39, 39]);
});

test('a fox looks more tired each time it gets slower', () => {
  assert.deepEqual([0, 9, 10, 24, 25, 39, 40, 150].map(tiredLevel), [0, 0, 1, 1, 2, 2, 3, 3]);
});
