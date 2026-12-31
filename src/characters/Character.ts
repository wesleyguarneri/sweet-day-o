// A character in the world: a CharacterMotor (simulation) driven by a
// MovementSource (keyboard/gamepad today; network or AI later) and drawn with
// a y-sorted animated sprite, plus an optional "P1".."P5" tag overhead.

import Phaser from 'phaser';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect } from '../collision/geometry.ts';
import { DEPTH } from '../config/gameConfig.ts';
import type { MovementSource } from '../input/MovementSource.ts';
import { characterAnimKey } from './CharacterAnimations.ts';
import { CharacterMotor } from './CharacterMotor.ts';
import type { CharacterDef } from './characterDefs.ts';
import type { Direction } from './movement.ts';

export class Character {
  readonly def: CharacterDef;
  readonly motor: CharacterMotor;
  readonly sprite: Phaser.GameObjects.Sprite;
  private source: MovementSource | null = null;
  private animKey = '';
  private tag: Phaser.GameObjects.Image | null = null;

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

  /** Show a floating tag (atlas frame) above the character, or hide it with null. */
  setTag(texture: string, frame: string | null): void {
    if (frame === null) {
      this.tag?.setVisible(false);
      return;
    }
    if (!this.tag) {
      // Tag art is 13x11 with its pointer tip at (6, 10).
      this.tag = this.sprite.scene.add.image(0, 0, texture, frame).setOrigin(6 / 13, 10 / 11);
      this.tag.setDepth(DEPTH.tags);
    }
    this.tag.setFrame(frame).setVisible(true);
    this.syncSprite();
  }

  /** Frame name of the visible tag, or null when no tag is shown. */
  get tagFrame(): string | null {
    return this.tag && this.tag.visible ? String(this.tag.frame.name) : null;
  }

  /** Advance one frame. `leash` limits where the character may walk (see groupLeash). */
  update(dt: number, leash: Rect | null = null): void {
    const intent = this.source?.getMovement() ?? { x: 0, y: 0 };
    this.motor.step(intent.x, intent.y, dt, leash);
    this.syncSprite();
  }

  /** Show exactly this pose (characters controlled from another computer). */
  pose(x: number, y: number, facing: Direction, moving: boolean): void {
    this.motor.x = x;
    this.motor.y = y;
    this.motor.facing = facing;
    this.motor.moving = moving;
    this.syncSprite();
  }

  destroy(): void {
    this.sprite.destroy();
    this.tag?.destroy();
  }

  /** Stop on the spot and stand idle. */
  halt(): void {
    this.teleport(this.motor.x, this.motor.y);
  }

  /** Move instantly (spawning, debugging). */
  teleport(x: number, y: number): void {
    this.motor.x = x;
    this.motor.y = y;
    this.motor.vx = 0;
    this.motor.vy = 0;
    this.syncSprite();
  }

  private syncSprite(): void {
    const m = this.motor;
    this.sprite.setPosition(m.x, m.y);
    this.sprite.setDepth(DEPTH.objects + m.y);
    // Tag floats 2px above the head; whole pixels keep it crisp.
    this.tag?.setPosition(Math.round(m.x), Math.round(m.y) - this.def.anchor.y - 2);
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
