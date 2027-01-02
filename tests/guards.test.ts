import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CharacterMotor } from '../src/characters/CharacterMotor.ts';
import { PIP, WOLF_GUARD } from '../src/characters/characterDefs.ts';
import { CollisionWorld } from '../src/collision/CollisionWorld.ts';
import { carrySpeed } from '../src/game/carrySpeed.ts';
import { clearLine } from '../src/collision/sweep.ts';
import { GUARD_COUNT } from '../src/game/Round.ts';
import { fruitOfTree } from '../src/fruit/fruitCatalog.ts';
import { FRUIT_TUNING } from '../src/fruit/fruitCatalog.ts';
import { scatterSpots } from '../src/fruit/scatter.ts';
import { type FoxInfo, GuardBrain, type GuardWorld } from '../src/guards/GuardBrain.ts';
import { DIFFICULTIES, type Difficulty, GUARD_ABILITY, GUARD_TUNING } from '../src/guards/guardTuning.ts';
import { NavGrid } from '../src/guards/NavGrid.ts';
import { objectDef } from '../src/world/objectCatalog.ts';
import { MAPS, type MapId } from '../src/world/maps.ts';
import { Rng } from '../src/world/rng.ts';
import { buildCollisionWorld, buildSightWorld } from '../src/world/worldCollision.ts';

for (const id of Object.keys(MAPS) as MapId[]) {
  const map = MAPS[id].build();
  const world = buildCollisionWorld(map);
  const hb = WOLF_GUARD.motor.hitbox;
  const nav = new NavGrid(world, hb);
  const trunks = map.objects
    .filter((o) => fruitOfTree(o.kind))
    .map((o) => {
      const c = objectDef(o.kind).colliders[0];
      return { x: o.x + c.x + c.w / 2, y: o.y + c.y + c.h / 2 };
    });
  const rng = new Rng(7);
  const shared: GuardWorld = { nav, sight: buildSightWorld(map), patrolPoints: trunks, random: () => rng.next() };
  const DT = 1 / 60;

  function makeGuard(x: number, y: number, difficulty: Difficulty = 'hard') {
    const brain = new GuardBrain(shared, GUARD_ABILITY[difficulty]);
    const motor = new CharacterMotor(world, WOLF_GUARD.motor, x, y);
    const top = WOLF_GUARD.motor.speed;
    return {
      brain,
      motor,
      step(foxes: FoxInfo[], others: (number | null)[] = []) {
        brain.update(DT, motor, foxes, others);
        motor.step(brain.velocity.x / top, brain.velocity.y / top, DT);
      },
    };
  }
  const fox = (x: number, y: number, immune = false, id = 0): FoxInfo => ({ id, x, y, immune });

  test(`${id}: guard posts are free, and guards can walk to every fruit tree`, () => {
    assert.ok(map.guardPosts.length >= GUARD_COUNT);
    for (const p of map.guardPosts) {
      assert.ok(!world.isBlocked({ x: p.x + hb.x, y: p.y + hb.y, w: hb.w, h: hb.h }));
      for (const t of trunks) {
        const path = nav.findPath(p, t);
        assert.ok(path && path.length > 0, `no way to ${t.x},${t.y}`);
        const end = path[path.length - 1];
        assert.ok(Math.hypot(end.x - t.x, end.y - t.y) < 24);
        let at = p;
        for (const leg of path) {
          assert.ok(clearLine(world, hb, at, leg), 'a leg runs into something');
          at = leg;
        }
      }
    }
  });

  test(`${id}: a guard spots a fox in the open and catches it if it stands still`, () => {
    const post = map.guardPosts[0];
    const g = makeGuard(post.x, post.y);
    const target = fox(post.x - 60, post.y);
    let t = 0;
    while (Math.hypot(g.motor.x - target.x, g.motor.y - target.y) > GUARD_TUNING.catchRadius && t < 5) {
      g.step([target]);
      t += DT;
    }
    assert.equal(g.brain.state, 'chase');
    assert.ok(t < 2, `took ${t}s`);
  });

  test(`${id}: a guard ignores immune foxes and stands still after a catch`, () => {
    const post = map.guardPosts[0];
    const g = makeGuard(post.x, post.y);
    g.step([fox(post.x - 40, post.y, true)]);
    assert.equal(g.brain.state, 'patrol');
    g.brain.caught();
    const x = g.motor.x;
    for (let t = 0; t < GUARD_TUNING.gloatSeconds - 0.1; t += DT) g.step([fox(post.x - 40, post.y)]);
    assert.equal(g.brain.state, 'gloat');
    assert.ok(Math.abs(g.motor.x - x) < 2);
    for (let t = 0; t < 0.3; t += DT) g.step([fox(post.x - 40, post.y)]);
    assert.equal(g.brain.state, 'chase');
  });

  test(`${id}: every difficulty still catches a fox that stands still, sooner the harder it is`, () => {
    const post = map.guardPosts[0];
    const times = DIFFICULTIES.map((d) => {
      const g = makeGuard(post.x, post.y, d);
      const target = fox(post.x - 60, post.y);
      let t = 0;
      while (Math.hypot(g.motor.x - target.x, g.motor.y - target.y) > GUARD_TUNING.catchRadius && t < 5) {
        g.step([target]);
        t += DT;
      }
      return t;
    });
    assert.ok(times[0] < 5 && times[0] > times[1] && times[1] > times[2], times.join());
  });

  test(`${id}: two guards split up between two foxes`, () => {
    const post = map.guardPosts[0];
    const g = makeGuard(post.x, post.y);
    g.step([fox(post.x - 40, post.y, false, 0), fox(post.x + 50, post.y, false, 1)], [0]);
    assert.equal(g.brain.targetId, 1);
  });

  test(`${id}: patrolling guards keep moving for three minutes and never enter a wall`, () => {
    for (const post of map.guardPosts) {
      const g = makeGuard(post.x, post.y);
      let still = 0;
      let longest = 0;
      const visited = new Set<string>();
      for (let t = 0; t < 180; t += DT) {
        const before = { x: g.motor.x, y: g.motor.y };
        g.step([fox(200, 200, true)]);
        const moved = Math.hypot(g.motor.x - before.x, g.motor.y - before.y);
        still = moved < 0.2 ? still + DT : 0;
        longest = Math.max(longest, still);
        assert.ok(!world.isBlocked(g.motor.hitboxAt()), `in a wall at ${g.motor.x},${g.motor.y}`);
        visited.add(`${Math.floor(g.motor.x / 128)},${Math.floor(g.motor.y / 128)}`);
      }
      assert.ok(longest < 1, `stood still for ${longest}s`);
      assert.ok(visited.size > 15, `only saw ${visited.size} areas`);
    }
  });

  test(`${id}: a guard hunts down a fox standing at any fruit tree`, () => {
    const times: number[] = [];
    for (const tree of trunks) {
      const p = map.guardPosts[0];
      const g = makeGuard(p.x, p.y);
      const target = fox(tree.x, tree.y + 9);
      let t = 0;
      while (Math.hypot(g.motor.x - target.x, g.motor.y - target.y) > GUARD_TUNING.catchRadius && t < 180) {
        g.step([target]);
        t += DT;
      }
      times.push(t);
    }
    assert.ok(times.every((t) => t < 180), times.map((t) => t.toFixed(0)).join());
  });

  test(`${id}: spilled fruit lands where the fox can walk straight to it, however much there is`, () => {
    const box = PIP.motor.hitbox;
    for (const from of [map.spawnPoints[0], ...trunks.map((t) => ({ x: t.x, y: t.y + 10 }))]) {
      for (const count of [0, 1, 40, 250]) {
        const spots = scatterSpots(world, box, from, count, () => rng.next());
        assert.equal(spots.length, count);
        for (const s of spots) assert.ok(clearLine(world, box, from, s), `unreachable spill at ${s.x},${s.y}`);
      }
    }
  });

  if (id === 'orchard') test(`${id}: hedges make narrow lanes across the map`, () => {
    assert.ok(map.objects.filter((o) => o.kind.startsWith('hedge_')).length > 400);
    // From most places you can stand, a wall is within three tiles left-right or up-down.
    let open = 0;
    let total = 0;
    const blocked = (x: number, y: number) => world.isBlocked({ x: x + hb.x, y: y + hb.y, w: hb.w, h: hb.h });
    const gap = (x: number, y: number, dx: number, dy: number) => {
      let n = 0;
      for (const s of [-1, 1]) for (let k = 4; k <= 96 && !blocked(x + dx * k * s, y + dy * k * s); k += 4) n += 4;
      return n;
    };
    for (let y = 130; y < 1040; y += 20)
      for (let x = 120; x < 1440; x += 20) {
        if (blocked(x, y)) continue;
        total++;
        if (Math.min(gap(x, y, 1, 0), gap(x, y, 0, 1)) > 96) open++;
      }
    console.log(`open ground: ${((open / total) * 100).toFixed(0)}%`);
    assert.ok(open / total < 0.3, `${open}/${total} still open`);
  });
}

/** How far ahead (px) a fox carrying `carried` is after running 5 s from a guard 20 px behind it; 0 if caught. */
function lead(difficulty: Difficulty, carried: number): number {
  const world = new CollisionWorld({ x: 0, y: 0, w: 4000, h: 200 });
  const nav = new NavGrid(world, PIP.motor.hitbox);
  const brain = new GuardBrain({ nav, sight: world, patrolPoints: [], random: () => 0.5 }, GUARD_ABILITY[difficulty]);
  const guard = new CharacterMotor(world, WOLF_GUARD.motor, 100, 100);
  const runner = new CharacterMotor(world, PIP.motor, 120, 100);
  runner.speedScale = carrySpeed(carried);
  const top = WOLF_GUARD.motor.speed;
  for (let t = 0; t < 5; t += 1 / 60) {
    brain.update(1 / 60, guard, [{ id: 0, x: runner.x, y: runner.y, immune: false }], []);
    guard.step(brain.velocity.x / top, brain.velocity.y / top, 1 / 60);
    runner.step(1, 0, 1 / 60);
    if (Math.hypot(guard.x - runner.x, guard.y - runner.y) <= GUARD_TUNING.catchRadius) return 0;
  }
  return Math.hypot(guard.x - runner.x, guard.y - runner.y);
}

test('the easier the setting, the further a running fox gets from a guard, whatever it carries', () => {
  for (const carried of [0, 10, 25, 40]) {
    const [easy, normal, hard] = DIFFICULTIES.map((d) => lead(d, carried));
    console.log(`lead with ${carried} fruit: easy ${easy.toFixed(0)}, normal ${normal.toFixed(0)}, hard ${hard.toFixed(0)}`);
    assert.ok(easy > normal + 15 && normal > hard + 15, `${carried}: ${easy}, ${normal}, ${hard}`);
    assert.ok(normal > 40, 'on Normal a fox that keeps running gets clear');
  }
});

test('dropped fruit lands behind the fox and out of reach; against a wall it lands elsewhere', () => {
  const world = new CollisionWorld({ x: 0, y: 0, w: 400, h: 400 });
  const box = PIP.motor.hitbox;
  for (const toward of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
    const spots = scatterSpots(world, box, { x: 200, y: 200 }, 15, Math.random, toward);
    assert.equal(spots.length, 15);
    for (const s of spots) {
      const d = { x: s.x - 200, y: s.y - 200 };
      assert.ok(d.x * toward.x + d.y * toward.y > 0, 'behind');
      assert.ok(Math.hypot(d.x, d.y) > FRUIT_TUNING.pickupRadius, 'not under the fox');
    }
  }
  for (const s of scatterSpots(world, box, { x: 10, y: 200 }, 5, Math.random, { x: -1, y: 0 })) assert.ok(s.x > 0);
});
