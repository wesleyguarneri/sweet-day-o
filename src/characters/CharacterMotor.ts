// The simulation half of a character: position, velocity, facing and
// collision. Rendering lives in Character.ts. Keeping this engine-free means
// the same motor can later run for remote players or on a server.

import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import { type Rect, type Vec2, contains } from '../collision/geometry.ts';
import { clipToLeash } from '../players/groupLeash.ts';
import { type Direction, approach, facingFor, isPartOf, normalizeIntent } from './movement.ts';

export interface MotorConfig {
  /** Top speed in px/s. */
  speed: number;
  /** Acceleration toward the desired velocity (px/s²). */
  acceleration: number;
  /** Deceleration when there is no input (px/s²). */
  deceleration: number;
  /** Collision box at the feet, relative to the feet anchor point. */
  hitbox: Rect;
}

/** What a fox does at a tree trunk: shaking it, or struggling with a great tree. */
export type Effort = 'shake' | 'heave';

export interface MotorState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: Direction;
  moving: boolean;
  effort: Effort | null;
}

/** How long a character keeps facing diagonally once only one of the two directions is held. */
const STRAIGHTEN_SECONDS = 0.07;
/** Below this speed (px/s) a character counts as standing still. */
const MOVING_EPSILON = 4;

export class CharacterMotor {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  facing: Direction = 'down';
  moving = false;
  effort: Effort | null = null;
  /** How long (s) it has been moving straight while still facing diagonally. */
  private straightFor = 0;
  /** Multiplies the top speed (see game/carrySpeed.ts). */
  speedScale = 1;
  readonly config: MotorConfig;
  private readonly world: CollisionWorld;

  constructor(world: CollisionWorld, config: MotorConfig, x: number, y: number) {
    this.world = world;
    this.config = config;
    this.x = x;
    this.y = y;
  }

  hitboxAt(x = this.x, y = this.y): Rect {
    const h = this.config.hitbox;
    return { x: x + h.x, y: y + h.y, w: h.w, h: h.h };
  }

  /**
   * Advance the simulation by `dt` seconds with a desired movement direction
   * (any length; it is normalised to at most 1). `leash`, if given, is the
   * area the character's ground position must stay inside.
   */
  step(intentX: number, intentY: number, dt: number, leash: Rect | null = null): void {
    const intent = normalizeIntent(intentX, intentY);
    const hasInput = intent.x !== 0 || intent.y !== 0;
    const speed = this.config.speed * this.speedScale;
    const target: Vec2 = { x: intent.x * speed, y: intent.y * speed };
    const rate = hasInput ? this.config.acceleration : this.config.deceleration;
    const v = approach({ x: this.vx, y: this.vy }, target, rate, dt);

    let dx = v.x * dt;
    let dy = v.y * dt;
    let limit: Rect | null = null;
    if (leash) {
      const h = this.config.hitbox;
      // The leash constrains the feet point; express it for the hitbox.
      const boxLimit = { x: leash.x + h.x, y: leash.y + h.y, w: leash.w + h.w, h: leash.h + h.h };
      if (contains(boxLimit, this.hitboxAt())) {
        limit = boxLimit; // enforced inside collision (also covers sliding & nudges)
      } else {
        // Already outside (e.g. the window shrank): only allow moving back in.
        const clipped = clipToLeash(this.x, this.y, dx, dy, leash);
        dx = clipped.x;
        dy = clipped.y;
      }
    }
    const result = this.world.move(this.hitboxAt(), dx, dy, limit);
    this.x += result.dx;
    this.y += result.dy;
    // Kill velocity into walls so we do not "stick" with stored momentum.
    // A corner nudge counts as progress, so keep the velocity in that case.
    this.vx = result.blockedX && Math.abs(result.dx) < 1e-6 && Math.abs(result.dy) < 1e-6 ? 0 : v.x;
    this.vy = result.blockedY && Math.abs(result.dy) < 1e-6 && Math.abs(result.dx) < 1e-6 ? 0 : v.y;

    const actualSpeed = dt > 0 ? Math.hypot(result.dx, result.dy) / dt : 0;
    // Face where the player is *trying* to go — feels responsive even when
    // pushing against a wall.
    if (hasInput) {
      const facing = facingFor(intent.x, intent.y, this.facing);
      // Two keys are never let go at quite the same moment: wait before turning
      // from a diagonal to one of its halves, so stopping keeps the diagonal.
      this.straightFor = isPartOf(facing, this.facing) ? this.straightFor + dt : 0;
      if (this.straightFor === 0 || this.straightFor > STRAIGHTEN_SECONDS) {
        this.facing = facing;
        this.straightFor = 0;
      }
    } else this.straightFor = 0;
    this.moving = hasInput && actualSpeed > MOVING_EPSILON;
  }

  snapshot(): MotorState {
    return { x: this.x, y: this.y, vx: this.vx, vy: this.vy, facing: this.facing, moving: this.moving, effort: this.effort };
  }
}
