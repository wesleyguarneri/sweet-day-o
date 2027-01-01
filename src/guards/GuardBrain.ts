// Engine-free guard AI. A guard patrols between the fruit trees (favouring
// trees near the foxes), chases any fox it spots, and searches the place it
// last saw one before going back on patrol.

import type { CollisionWorld } from '../collision/CollisionWorld.ts';
import type { Rect, Vec2 } from '../collision/geometry.ts';
import { clearLine } from '../collision/sweep.ts';
import { GUARD_TUNING as T, type GuardAbility } from './guardTuning.ts';
import type { NavGrid } from './NavGrid.ts';

export type GuardState = 'hold' | 'patrol' | 'chase' | 'search' | 'gloat';

export interface FoxInfo {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  /** Recently caught, so not worth chasing right now. */
  readonly immune: boolean;
}

/** What every guard shares. */
export interface GuardWorld {
  readonly nav: NavGrid;
  /** Only things that block a guard's view (hedges and buildings). */
  readonly sight: CollisionWorld;
  /** Places worth checking: the fruit trees' trunks. */
  readonly patrolPoints: readonly Vec2[];
  readonly random: () => number;
}

const EYE: Rect = { x: -1, y: -1, w: 2, h: 2 };

export class GuardBrain {
  state: GuardState = 'hold';
  /** Fox being chased. */
  targetId: number | null = null;
  /** Desired velocity (px/s). */
  velocity: Vec2 = { x: 0, y: 0 };
  private readonly world: GuardWorld;
  private readonly ability: GuardAbility;
  private path: Vec2[] = [];
  private repathIn = 0;
  private unseenFor = 0;
  private lastSeen: Vec2 = { x: 0, y: 0 };
  private gloatFor = 0;
  private dashFor = 0;
  private dashReadyIn = 0;
  private stuckFor = 0;
  private previous: Vec2 | null = null;

  constructor(world: GuardWorld, ability: GuardAbility = T) {
    this.world = world;
    this.ability = ability;
  }

  /** Called when this guard has just caught a fox. */
  caught(): void {
    this.state = 'gloat';
    this.gloatFor = T.gloatSeconds;
    this.targetId = null;
    this.path = [];
  }

  /**
   * Decide where to go. `othersTargets` are the foxes other guards are
   * chasing, so guards split up when they can.
   */
  update(dt: number, at: Vec2, foxes: readonly FoxInfo[], othersTargets: readonly (number | null)[]): void {
    this.dashReadyIn -= dt;
    this.dashFor -= dt;
    this.repathIn -= dt;
    if (this.state === 'hold') this.state = 'patrol';
    if (this.state === 'gloat') {
      this.gloatFor -= dt;
      this.velocity = { x: 0, y: 0 };
      this.previous = null;
      if (this.gloatFor > 0) return;
      this.state = 'patrol';
    }

    this.look(dt, at, foxes, othersTargets);
    this.checkStuck(dt, at);
    const speed = this.state === 'chase' ? this.chase(at, foxes) : this.wander(at, foxes);
    this.follow(at, speed);
  }

  private sees(at: Vec2, fox: Vec2): boolean {
    const d = Math.hypot(fox.x - at.x, fox.y - at.y);
    return d <= this.ability.hearRange || (d <= this.ability.sightRange && clearLine(this.world.sight, EYE, at, fox, 4));
  }

  private look(dt: number, at: Vec2, foxes: readonly FoxInfo[], othersTargets: readonly (number | null)[]): void {
    let best: FoxInfo | null = null;
    let bestScore = Infinity;
    for (const f of foxes) {
      if (f.immune || !this.sees(at, f)) continue;
      let score = Math.hypot(f.x - at.x, f.y - at.y);
      if (othersTargets.includes(f.id)) score += 80;
      if (f.id === this.targetId) score -= 32; // don't flip-flop between two foxes
      if (score < bestScore) {
        best = f;
        bestScore = score;
      }
    }
    if (best) {
      if (best.id !== this.targetId) this.repathIn = 0;
      this.state = 'chase';
      this.targetId = best.id;
      this.unseenFor = 0;
      this.lastSeen = { x: best.x, y: best.y };
      return;
    }
    if (this.state !== 'chase') return;
    const target = foxes.find((f) => f.id === this.targetId);
    this.unseenFor += dt;
    if (target && !target.immune && this.unseenFor < this.ability.memorySeconds) {
      this.lastSeen = { x: target.x, y: target.y };
      return;
    }
    // Lost it: go and look where it was last known to be.
    this.state = target?.immune ? 'patrol' : 'search';
    this.targetId = null;
    this.path = this.state === 'search' ? (this.world.nav.findPath(at, this.lastSeen) ?? []) : [];
  }

  private chase(at: Vec2, foxes: readonly FoxInfo[]): number {
    const target = foxes.find((f) => f.id === this.targetId) ?? this.lastSeen;
    if (this.repathIn <= 0) {
      this.path = this.world.nav.findPath(at, target) ?? [];
      this.repathIn = T.repathSeconds;
    }
    const near = Math.hypot(target.x - at.x, target.y - at.y) < T.dashRange;
    if (near && this.unseenFor === 0 && this.dashReadyIn <= 0) {
      this.dashFor = this.ability.dashSeconds;
      this.dashReadyIn = this.ability.dashCooldown;
    }
    return this.dashFor > 0 ? this.ability.dashSpeed : this.ability.chaseSpeed;
  }

  private wander(at: Vec2, foxes: readonly FoxInfo[]): number {
    if (this.path.length === 0) {
      this.state = 'patrol';
      const goal = this.pickPatrolPoint(at, foxes);
      this.path = (goal && this.world.nav.findPath(at, goal)) ?? [];
    }
    return this.state === 'search' ? this.ability.chaseSpeed : this.ability.patrolSpeed;
  }

  /** Usually the tree nearest a random fox; sometimes any tree. */
  private pickPatrolPoint(at: Vec2, foxes: readonly FoxInfo[]): Vec2 | null {
    const { patrolPoints, random } = this.world;
    const far = patrolPoints.filter((p) => Math.hypot(p.x - at.x, p.y - at.y) > 48);
    if (far.length === 0) return null;
    const any = far[Math.min(far.length - 1, Math.floor(random() * far.length))];
    if (foxes.length === 0 || random() > 0.65) return any;
    const fox = foxes[Math.min(foxes.length - 1, Math.floor(random() * foxes.length))];
    const distance = (p: Vec2) => Math.hypot(p.x - fox.x, p.y - fox.y);
    return far.reduce((a, b) => (distance(b) < distance(a) ? b : a));
  }

  private checkStuck(dt: number, at: Vec2): void {
    const wantsToMove = this.velocity.x !== 0 || this.velocity.y !== 0;
    const moved = this.previous ? Math.hypot(at.x - this.previous.x, at.y - this.previous.y) : Infinity;
    this.stuckFor = wantsToMove && moved < 10 * dt ? this.stuckFor + dt : 0;
    this.previous = { ...at };
    if (this.stuckFor > 0.4) {
      this.path = [];
      this.repathIn = 0;
      this.stuckFor = 0;
    }
  }

  private follow(at: Vec2, speed: number): void {
    const { path } = this;
    const left = () => Math.hypot(path[0].x - at.x, path[0].y - at.y);
    // Corners may be cut a little, but not if something is in the way of the next leg.
    while (path.length > 0 && left() < 2.5 && (path.length === 1 || left() < 0.6 || this.world.nav.clear(at, path[1]))) path.shift();
    const next = this.path[0];
    if (!next) {
      this.velocity = { x: 0, y: 0 };
      return;
    }
    const d = Math.hypot(next.x - at.x, next.y - at.y);
    const pace = d < 2.5 ? Math.min(speed, d * 12) : speed; // settle on the corner instead of overshooting
    this.velocity = { x: ((next.x - at.x) / d) * pace, y: ((next.y - at.y) / d) * pace };
  }
}
