import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIP } from '../src/characters/characterDefs.ts';
import { CollisionWorld } from '../src/collision/CollisionWorld.ts';
import type { FruitSystem, FruitTree } from '../src/fruit/FruitSystem.ts';
import { FruitTreeState } from '../src/fruit/FruitTreeState.ts';
import { TreeWork } from '../src/fruit/TreeWork.ts';
import { type Trunk, pickSide, sideSpot } from '../src/fruit/treeSides.ts';
import type { LocalPlayer, PlayerManager } from '../src/players/PlayerManager.ts';

const box = PIP.motor.hitbox;

/** One tree at (200, 200) and some foxes, without the game engine. */
function scene(great: boolean, foxes: [number, number][], hands: 1 | 2 | 3 = great ? 2 : 1) {
  const world = new CollisionWorld({ x: 0, y: 0, w: 400, h: 400 });
  const half = great ? 9 : 7;
  world.addStatic({ x: 200 - half, y: 193, w: half * 2, h: 8 }, 'tree');
  const state = new FruitTreeState(great ? 10 : 5);
  const tree = { great, hands, x: 200, y: 200, trunk: { x: 200, y: 197 }, halfWidth: half, state } as FruitTree;
  let strained = 0;
  const fruit = {
    trees: [tree],
    treeInReach: (p: { x: number; y: number }) => (Math.hypot(p.x - 200, p.y - 197) <= 32 ? tree : null),
    shake: () => state.shake(Math.random).length,
    strain: () => void strained++,
  } as unknown as FruitSystem;
  const players = foxes.map(([x, y], index) => ({
    index, stunned: 0, effort: null, character: { x, y, motor: { effort: null } },
  })) as unknown as LocalPlayer[];
  const manager = {
    players,
    brace(p: LocalPlayer, kind: 'shake' | 'heave', side: number, at: { x: number; y: number } | null) {
      p.effort = { kind, age: 0, toward: { x: -side, y: 0 }, held: null };
      p.character.motor.effort = kind;
      if (at) Object.assign(p.character, at);
    },
    finishHeave(p: LocalPlayer) {
      p.effort = null;
      p.character.motor.effort = 'shake';
    },
  } as unknown as PlayerManager;
  return { work: new TreeWork(world, box, fruit, manager), state, players, strained: () => strained };
}

test('one fox shakes an ordinary tree from either side, and everything falls', () => {
  for (const x of [180, 220]) {
    const s = scene(false, [[x, 200]]);
    assert.equal(s.work.actionFor(s.players[0]), 'shake');
    s.work.press(s.players[0], true);
    assert.equal(s.state.hangingCount, 0);
    assert.equal(s.players[0].character.x, x < 200 ? 187 : 213);
    assert.equal(s.players[0].effort?.kind, 'shake');
  }
});

test('a tree without fruit cannot be shaken', () => {
  for (const great of [false, true]) {
    const s = scene(great, [[180, 200]]);
    s.state.fill(0, Math.random);
    assert.equal(s.work.actionFor(s.players[0]), null);
    s.work.press(s.players[0], true);
    assert.equal(s.players[0].effort, null);
  }
});

test('a triple tree takes three foxes: left, right and in front, wherever they come from', () => {
  const s = scene(true, [[182, 203], [180, 204], [221, 203], [300, 300]], 3);
  const [a, b, c] = s.players;
  s.work.press(a, true);
  assert.deepEqual(s.work.progress(a), { at: 1, of: 3 });
  s.work.press(b, true);
  assert.deepEqual([b.character.x, b.character.y], [200, 207], 'the second goes round to the front');
  for (let i = 0; i < 60; i++) s.work.update(1 / 60, true);
  assert.equal(s.state.hangingCount, 10, 'two are not enough');
  assert.deepEqual(s.work.progress(a), { at: 2, of: 3 });
  s.work.press(c, true);
  s.work.update(1 / 60, true);
  assert.equal(s.state.hangingCount, 0);
});

test('if somebody leaves, the foxes that are left are enough', () => {
  const s = scene(true, [[182, 203], [221, 203]], 3);
  for (const p of s.players) s.work.press(p, true);
  s.work.update(1 / 60, true);
  assert.equal(s.state.hangingCount, 0);
});

test('one fox only struggles with a great tree; a second on the other side brings everything down', () => {
  const s = scene(true, [[182, 203], [225, 200]]);
  const [a, b] = s.players;
  s.work.press(a, true);
  assert.equal(a.effort?.kind, 'heave');
  for (let i = 0; i < 600; i++) s.work.update(1 / 60, true);
  assert.equal(s.state.hangingCount, 10, 'nothing falls for one fox');
  assert.ok(s.strained() > 0);
  s.work.press(b, true);
  s.work.update(1 / 60, true);
  assert.equal(s.state.hangingCount, 0);
  assert.ok([a, b].every((p) => p.character.motor.effort === 'shake'), 'both finish with a shake');
});

test('two foxes on the same side are not enough, and the second is sent to the other side', () => {
  const s = scene(true, [[182, 203], [178, 200]]);
  const [a, b] = s.players;
  s.work.press(a, true);
  assert.equal(s.work.actionFor(b), 'otherside');
  s.work.press(b, true);
  assert.equal(b.effort, null);
  s.work.update(1 / 60, true);
  assert.equal(s.state.hangingCount, 10);
});

test('a caught fox no longer counts, and guests never drop fruit themselves', () => {
  const s = scene(true, [[182, 203], [225, 200]]);
  s.work.press(s.players[0], false);
  s.work.press(s.players[1], false);
  s.work.update(1 / 60, false);
  assert.equal(s.state.hangingCount, 10);
  s.players[0].stunned = 0.5;
  s.work.update(1 / 60, true);
  assert.equal(s.state.hangingCount, 10);
});

test('a fox in front of or behind a trunk takes whichever side is free, but never hops through a wall', () => {
  const world = new CollisionWorld({ x: 0, y: 0, w: 400, h: 400 });
  world.addStatic({ x: 191, y: 193, w: 18, h: 8 }, 'tree');
  const tree: Trunk = { x: 200, y: 200, trunk: { x: 200, y: 197 }, halfWidth: 9, hands: 2 };
  for (const y of [208, 190]) {
    assert.equal(pickSide(world, box, tree, { x: 198, y }), -1);
    assert.equal(pickSide(world, box, tree, { x: 198, y }, (s) => s === -1), 1);
    assert.equal(pickSide(world, box, tree, { x: 198, y }, () => true), null);
  }
  const at = sideSpot(tree, 1);
  assert.ok(!world.isBlocked({ x: at.x + box.x, y: at.y + box.y, w: box.w, h: box.h }));
  world.addStatic({ x: 218, y: 150, w: 3, h: 100 }, 'fence');
  assert.equal(pickSide(world, box, tree, { x: 228, y: 200 }), null);
});
