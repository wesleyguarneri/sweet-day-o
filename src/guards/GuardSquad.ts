// The wolf guards in the world: sprites and movement for each GuardBrain, and
// the check for whether one has caught a fox.

import type Phaser from 'phaser';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import type { Sounds } from '../audio/Sounds.ts';
import { Character } from '../characters/Character.ts';
import { WOLF_GUARD } from '../characters/characterDefs.ts';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Vec2 } from '../collision/geometry.ts';
import { DEPTH } from '../config/gameConfig.ts';
import { type GuardRow, unpackPose } from '../online/gameProtocol.ts';
import { RemoteMover } from '../online/RemoteMover.ts';
import { type FoxInfo, GuardBrain, type GuardWorld } from './GuardBrain.ts';
import { type Difficulty, GUARD_ABILITY, GUARD_TUNING } from './guardTuning.ts';

interface Guard {
  readonly character: Character;
  readonly brain: GuardBrain;
  readonly alert: Phaser.GameObjects.Image;
  /** Used on guests' computers, where the host decides what guards do. */
  readonly mover: RemoteMover;
}

const MAX_SUBSTEP = 1 / 60;

export class GuardSquad {
  readonly guards: Guard[] = [];
  private readonly scene: Phaser.Scene;
  private readonly collision: CollisionWorld;
  private readonly world: GuardWorld;
  private readonly posts: readonly Vec2[];
  private readonly sounds: Sounds;

  constructor(scene: Phaser.Scene, collision: CollisionWorld, world: GuardWorld, posts: readonly Vec2[], sounds: Sounds) {
    this.scene = scene;
    this.collision = collision;
    this.world = world;
    this.posts = posts;
    this.sounds = sounds;
  }

  /** Put `count` fresh guards at their posts (0 removes them all). */
  deploy(count: number, difficulty: Difficulty): void {
    for (const g of this.guards) {
      g.character.destroy();
      g.alert.destroy();
    }
    this.guards.length = 0;
    for (const post of this.posts.slice(0, count)) {
      const character = new Character(this.scene, WOLF_GUARD, this.collision, post.x, post.y);
      const brain = new GuardBrain(this.world, GUARD_ABILITY[difficulty]);
      const top = WOLF_GUARD.motor.speed;
      character.setMovementSource({ getMovement: () => ({ x: brain.velocity.x / top, y: brain.velocity.y / top }) });
      const alert = this.scene.add.image(0, 0, ASSET_KEYS.objects, 'alert').setOrigin(0.5, 1).setDepth(DEPTH.tags).setVisible(false);
      this.guards.push({ character, brain, alert, mover: new RemoteMover(character) });
    }
  }

  /** Move every guard. Returns the ids of foxes caught during this frame. */
  update(dt: number, foxes: readonly FoxInfo[]): number[] {
    const caught = new Set<number>();
    const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP - 1e-9));
    for (let s = 0; s < steps; s++) {
      for (const g of this.guards) {
        const others = this.guards.filter((o) => o !== g).map((o) => o.brain.targetId);
        const free = foxes.map((f) => (caught.has(f.id) ? { ...f, immune: true } : f));
        g.brain.update(dt / steps, g.character, free, others);
        g.character.update(dt / steps);
        if (g.brain.state === 'gloat') continue;
        const hit = free.find((f) => !f.immune && Math.hypot(f.x - g.character.x, f.y - g.character.y) <= GUARD_TUNING.catchRadius);
        if (!hit) continue;
        caught.add(hit.id);
        g.brain.caught();
      }
    }
    for (const g of this.guards) {
      this.placeAlert(g);
      this.showAlert(g, g.brain.state === 'chase');
    }
    return [...caught];
  }

  /** The "!" over a guard that is after a fox, with a sound when it appears. */
  private showAlert(g: Guard, on: boolean): void {
    if (on && !g.alert.visible) this.sounds.play('alert', g.character);
    g.alert.setVisible(on);
  }

  private placeAlert(g: Guard): void {
    g.alert.setPosition(Math.round(g.character.x), Math.round(g.character.y) - WOLF_GUARD.anchor.y - 1);
  }

  /** Guest: take over what the host reported. */
  mirror(rows: readonly GuardRow[]): void {
    this.guards.forEach((g, i) => {
      const row = rows[i];
      if (!row) return;
      g.mover.set(unpackPose(row[0], row[1], row[2], row[3]));
      this.showAlert(g, row[4] === 1);
    });
  }

  /** Guest: glide toward the last reported positions. */
  follow(dt: number): void {
    for (const g of this.guards) {
      g.mover.update(dt);
      this.placeAlert(g);
    }
  }

  /** Stand still (the round is over). */
  halt(): void {
    for (const g of this.guards) {
      g.character.halt();
      g.alert.setVisible(false);
    }
  }
}
