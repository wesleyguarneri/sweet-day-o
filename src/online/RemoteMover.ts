import type { Character } from '../characters/Character.ts';
import type { Pose } from './gameProtocol.ts';

/** How quickly a character closes in on its last reported position (1/s). */
const CATCH_UP = 18;
/** Further than this (px) it jumps instead of sliding. */
const JUMP = 72;

/** Moves a character that somebody else controls smoothly between updates. */
export class RemoteMover {
  private readonly character: Character;
  private goal: Pose | null = null;

  constructor(character: Character) {
    this.character = character;
  }

  set(pose: Pose): void {
    this.goal = pose;
  }

  update(dt: number): void {
    const g = this.goal;
    if (!g) return;
    const { x, y } = this.character;
    const far = Math.hypot(g.x - x, g.y - y) > JUMP;
    const t = far ? 1 : 1 - Math.exp(-CATCH_UP * dt);
    this.character.pose(x + (g.x - x) * t, y + (g.y - y) * t, g.facing, g.moving, g.effort);
  }
}
