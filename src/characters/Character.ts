// A character in the world: a CharacterMotor (simulation) driven by a
// MovementSource (keyboard today; network or AI later) and drawn with a
// y-sorted animated sprite.

import Phaser from 'phaser';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import { DEPTH } from '../config/gameConfig.ts';
import type { MovementSource } from '../input/MovementSource.ts';
import { characterAnimKey } from './CharacterAnimations.ts';
import { CharacterMotor } from './CharacterMotor.ts';
import type { CharacterDef } from './characterDefs.ts';

export class Character {
  readonly def: CharacterDef;
  readonly motor: CharacterMotor;
  readonly sprite: Phaser.GameObjects.Sprite;
  private source: MovementSource | null = null;
  private animKey = '';

  constructor(scene: Phaser.Scene, def: CharacterDef, world: CollisionWorld, x: number, y: number) {
    this.def = def;
    this.motor = new CharacterMotor(world, def.motor, x, y);
    this.sprite = scene.add.sprite(x, y, def.textureKey, def.rows.down * def.framesPerRow);
    this.sprite.setOrigin(def.anchor.x / def.frameWidth, def.anchor.y / def.frameHeight);
    this.syncSprite();
  }

  /** Ground position (between the feet). Used by the camera. */
  get x(): number {
    return this.motor.x;
  }

  get y(): number {
    return this.motor.y;
  }

  setMovementSource(source: MovementSource | null): void {
    this.source = source;
  }

  update(dt: number): void {
    const intent = this.source?.getMovement() ?? { x: 0, y: 0 };
    this.motor.step(intent.x, intent.y, dt);
    this.syncSprite();
  }

  private syncSprite(): void {
    const m = this.motor;
    this.sprite.setPosition(m.x, m.y);
    this.sprite.setDepth(DEPTH.objects + m.y);
    const key = characterAnimKey(this.def, m.moving ? 'walk' : 'idle', m.facing);
    if (key !== this.animKey) {
      // When turning mid-stride keep the stride phase so the gait stays smooth.
      const turning = m.moving && this.animKey.includes('-walk-');
      const startFrame = turning ? (this.sprite.anims.currentFrame?.index ?? 1) - 1 : 0;
      this.sprite.anims.play({ key, startFrame });
      this.animKey = key;
    }
  }
}
