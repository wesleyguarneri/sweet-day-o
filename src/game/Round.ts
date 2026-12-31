// Engine-free rules of one round: the foxes share a single fruit goal, which
// grows with the number of foxes. Reaching it wins the round.

/** Fruit the team needs per fox: 50 alone, 100 for two, 150 for three… */
export const FRUIT_GOAL_PER_PLAYER = 50;

/** Seconds after a win before a button press can start the next round, so
 * someone still mashing "shake" doesn't skip the congratulations. */
export const RESTART_DELAY = 1;

export function teamGoal(playerCount: number): number {
  return FRUIT_GOAL_PER_PLAYER * Math.max(1, playerCount);
}

export class Round {
  private wonFor = -1;

  get won(): boolean {
    return this.wonFor >= 0;
  }

  /** True once a button press may start the next round. */
  get acceptsRestart(): boolean {
    return this.wonFor >= RESTART_DELAY;
  }

  /** Advance the round. Returns true only on the step the goal is reached. */
  update(dt: number, teamFruit: number, playerCount: number): boolean {
    if (this.won) {
      this.wonFor += dt;
      return false;
    }
    if (teamFruit < teamGoal(playerCount)) return false;
    this.wonFor = 0;
    return true;
  }

  restart(): void {
    this.wonFor = -1;
  }
}
