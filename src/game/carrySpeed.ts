// The more fruit a fox carries, the slower it runs. On Hard, guards chase at 68.4 px/s
// and dash at 83.8; an ordinary fox runs at 84.

export interface SpeedStage {
  /** The most fruit a fox can carry and still be in this stage. */
  readonly upTo: number;
  /** Multiplies the fox's ordinary speed. */
  readonly scale: number;
}

/** Fastest first. Even fully loaded, a fox just outruns a guard that isn't dashing. */
export const SPEED_STAGES: readonly SpeedStage[] = [
  { upTo: 7, scale: 1.12 }, // 94 px/s
  { upTo: 15, scale: 1 }, // 84
  { upTo: 23, scale: 0.92 }, // 77
  { upTo: Infinity, scale: 0.84 }, // 71
];

/** Which stage (0 = fastest) a fox carrying this much is in. */
export function speedStage(carried: number): number {
  return SPEED_STAGES.findIndex((s) => carried <= s.upTo);
}

export function carrySpeed(carried: number): number {
  return SPEED_STAGES[speedStage(carried)].scale;
}
