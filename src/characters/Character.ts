// A character in the world: a CharacterMotor (simulation) driven by a
// MovementSource (keyboard/gamepad today; network or AI later) and drawn with
// a y-sorted animated sprite, plus an optional "P1".."P4" tag overhead.

import Phaser from 'phaser';
import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { DEPTH } from '../config/gameConfig.ts';
import { ASSET_KEYS } from '../assets/assetManifest.ts';
import type { MovementSource } from '../input/MovementSource.ts';
import { characterAnimKey } from './CharacterAnimations.ts';
import { CharacterMotor, type Effort } from './CharacterMotor.ts';
import { BASKET, TIRED, type CharacterDef } from './characterDefs.ts';
import type { Direction } from './movement.ts';

/** How long a fox takes to hop to the side of a trunk (s). */
const HOP_SECONDS = 0.1;

export class Character {
  readonly def: CharacterDef;
  readonly motor: CharacterMotor;
  readonly sprite: Phaser.GameObjects.Sprite;
  private source: MovementSource | null = null;
  private animKey = '';
  private tag: Phaser.GameObjects.Image | null = null;
  /** While hopping to a trunk: where the sprite still is, relative to the motor. */
  private hop: Vec2 = { x: 0, y: 0 };
  private hopLeft = 0;
  /** How far off the ground a cheering fox is (px). */
  private lift = 0;
  private basket: Phaser.GameObjects.Image | null = null;
  private basketLevel = 0;
  /** Tired face over the fox's own. */
  private face: Phaser.GameObjects.Image | null = null;
  private tired = 0;
  private puffIn = 0;
  private puffs = 0;
  /** How much longer the tongue hangs out (s). */
  private tongueFor = 0;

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

  /** Just above the head, or above the tag if it has one. */
  get labelY(): number {
    return this.motor.y - this.def.anchor.y - (this.tag?.visible ? 14 : 2) - this.heapHeight;
  }

  /** A full heap of fruit sticks out above the head. */
  private get heapHeight(): number {
    return this.basketLevel === BASKET.levels - 1 ? 3 : 0;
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

  /** Carry a basket that looks this full (see game/carrySpeed.ts). */
  setBasket(level: number): void {
    if (!this.basket) {
      this.basket = this.sprite.scene.add.image(0, 0, BASKET.textureKey, 0);
      this.basket.setOrigin(BASKET.anchor.x / BASKET.frameWidth, BASKET.anchor.y / BASKET.frameHeight);
      // Step in time with the fox.
      for (const e of [Phaser.Animations.Events.ANIMATION_START, Phaser.Animations.Events.ANIMATION_UPDATE]) this.sprite.on(e, this.syncOverlays, this);
    } else if (level === this.basketLevel) return;
    this.basketLevel = level;
    this.syncBasket();
  }

  setAlpha(alpha: number): void {
    this.sprite.setAlpha(alpha);
    this.basket?.setAlpha(alpha);
    this.face?.setAlpha(alpha);
  }

  /** Look this worn out (see tiredLevel in game/carrySpeed.ts). */
  setTired(level: number): void {
    if (level === this.tired) return;
    if (!this.face) {
      this.face = this.sprite.scene.add.image(0, 0, TIRED.textureKey, 0).setAlpha(this.sprite.alpha);
      this.face.setOrigin(this.def.anchor.x / this.def.frameWidth, this.def.anchor.y / this.def.frameHeight);
    }
    if (level > this.tired) this.puffIn = 0;
    if (level === 0) this.tongueFor = this.puffs = 0;
    this.tired = level;
    this.syncOverlays();
  }

  /** A tired fox huffs, more often the heavier its load. */
  breathe(dt: number): void {
    if (this.tired === 0) return;
    if (this.tongueFor > 0) {
      this.tongueFor -= dt;
      if (this.tongueFor <= 0) this.syncOverlays();
    }
    this.puffIn -= dt;
    if (this.puffIn > 0) return;
    this.puffIn = TIRED.puffEvery[this.tired - 1];
    if (++this.puffs >= TIRED.tonguePuffs[this.tired - 1]) {
      this.puffs = 0;
      this.tongueFor = TIRED.tongueSeconds;
      this.syncOverlays();
    }
    const { facing } = this.motor;
    const side = facing.endsWith('left') ? -1 : 1;
    const turned = facing.endsWith('left') || facing.endsWith('right');
    const away = facing.startsWith('up');
    const x = Math.round(this.sprite.x) + (turned ? side * 10 : 6);
    const y = Math.round(this.sprite.y) - (away ? 14 : 9);
    const { scene } = this.sprite;
    const puff = scene.add.image(x, y, ASSET_KEYS.objects, 'puff').setAlpha(0.95);
    puff.setDepth(this.sprite.depth + (away ? -0.002 : 0.002));
    scene.tweens.add({ targets: puff, x: x + side * 7, y: y - 5, alpha: 0, scale: 1.4, duration: 480, ease: 'Quad.easeOut', onComplete: () => puff.destroy() });
  }

  /** Keep what's drawn over the fox in step with its animation. */
  private syncOverlays(): void {
    this.syncBasket();
    if (!this.face) return;
    this.face.setVisible(this.tired > 0);
    if (this.tired === 0) return;
    const set = this.tired - 1 + (this.tongueFor > 0 ? TIRED.levels : 0);
    this.face.setFrame(set * TIRED.framesPerLevel + Number(this.sprite.frame.name));
    this.face.setPosition(this.sprite.x, this.sprite.y).setDepth(this.sprite.depth + 0.0005);
  }

  private syncBasket(): void {
    if (!this.basket) return;
    this.basket.setFrame(this.basketLevel * BASKET.framesPerLevel + Number(this.sprite.frame.name));
    this.basket.setPosition(this.sprite.x, this.sprite.y);
    // On the fox's back: behind it when it faces us, otherwise in front.
    this.basket.setDepth(this.sprite.depth + (this.motor.facing.startsWith('down') ? -0.001 : 0.001));
  }

  /** Frame the tired face shows, or null when the fox is fresh. */
  get tiredFrame(): number | null {
    return this.face?.visible ? Number(this.face.frame.name) : null;
  }

  /** Frame the basket shows, or null without one. */
  get basketFrame(): number | null {
    return this.basket && Number(this.basket.frame.name);
  }

  /** Frame name of the visible tag, or null when no tag is shown. */
  get tagFrame(): string | null {
    return this.tag && this.tag.visible ? String(this.tag.frame.name) : null;
  }

  /** Which way the player is pushing. */
  intent(): Vec2 {
    return this.source?.getMovement() ?? { x: 0, y: 0 };
  }

  /** Brace against a trunk: hop to `at` (if given) and start the effort. */
  brace(effort: Effort, facing: Direction, at: Vec2 | null): void {
    const m = this.motor;
    if (at) {
      this.hop = { x: m.x - at.x, y: m.y - at.y };
      this.hopLeft = HOP_SECONDS;
      m.x = at.x;
      m.y = at.y;
    }
    m.vx = m.vy = 0;
    m.moving = false;
    m.facing = facing;
    m.effort = effort;
    this.syncSprite();
  }

  /** Keep a braced character's sprite up to date; it doesn't walk. */
  strain(dt: number): void {
    this.hopLeft = Math.max(0, this.hopLeft - dt);
    this.syncSprite();
  }

  /** Jump for joy: `time` is how long the party has been going (s). */
  cheer(time: number): void {
    this.motor.facing = 'down';
    this.lift = time < 0 ? 0 : Math.round(Math.abs(Math.sin(time * 7)) * 9);
    this.syncSprite();
  }

  /** Advance one frame. `leash` limits where the character may walk (see groupLeash). */
  update(dt: number, leash: Rect | null = null): void {
    const intent = this.intent();
    this.hopLeft = 0;
    this.motor.step(intent.x, intent.y, dt, leash);
    this.syncSprite();
  }

  /** Show exactly this pose (characters controlled from another computer). */
  pose(x: number, y: number, facing: Direction, moving: boolean, effort: Effort | null): void {
    this.motor.x = x;
    this.motor.y = y;
    this.motor.facing = facing;
    this.motor.moving = moving;
    this.motor.effort = effort;
    this.syncSprite();
  }

  destroy(): void {
    this.sprite.destroy();
    this.basket?.destroy();
    this.face?.destroy();
    this.tag?.destroy();
  }

  /** Stop on the spot and stand idle. */
  halt(): void {
    this.motor.moving = false;
    this.teleport(this.motor.x, this.motor.y);
  }

  /** Move instantly (spawning, debugging). */
  teleport(x: number, y: number): void {
    this.motor.x = x;
    this.motor.y = y;
    this.motor.vx = 0;
    this.motor.vy = 0;
    this.motor.effort = null;
    this.hopLeft = 0;
    this.lift = 0;
    this.syncSprite();
  }

  private syncSprite(): void {
    const m = this.motor;
    const t = this.hopLeft / HOP_SECONDS;
    this.sprite.setPosition(m.x + this.hop.x * t, m.y + this.hop.y * t - this.lift);
    this.sprite.setDepth(DEPTH.objects + m.y);
    // Tag floats 2px above the head; whole pixels keep it crisp.
    this.tag?.setPosition(Math.round(m.x), Math.round(m.y) - this.def.anchor.y - 2 - this.heapHeight - this.lift);
    const sideways = m.facing === 'left' || m.facing === 'right';
    const braced = m.effort !== null && this.def.efforts !== undefined;
    // Pushing from the front, seen from behind: the walk on the spot does for that.
    const pushing = braced && m.facing === 'up';
    const state = m.effort && braced && sideways ? m.effort : m.moving || pushing ? 'walk' : 'idle';
    const key = characterAnimKey(this.def, state, m.facing);
    // Legs keep pace with the speed the load allows.
    this.sprite.anims.timeScale = pushing ? 1.3 : state === 'walk' ? m.speedScale : 1;
    if (key !== this.animKey) {
      // When turning mid-stride keep the stride phase so the gait stays smooth.
      const turning = state === 'walk' && this.animKey.includes('-walk-');
      const startFrame = turning ? (this.sprite.anims.currentFrame?.index ?? 1) - 1 : 0;
      this.sprite.anims.play({ key, startFrame });
      this.animKey = key;
    }
    this.syncOverlays();
  }
}
