/** How the wolf guards behave, at their hardest. Foxes run at 71 to 94 px/s, depending on their load. */
export const GUARD_TUNING = {
  patrolSpeed: 47.9,
  /** Slower than a fox: running away in the open works… */
  chaseSpeed: 68.4,
  /** …but a guard that gets close makes a short dash, about as fast as a fox. */
  dashSpeed: 83.8,
  dashRange: 64,
  dashSeconds: 1.2,
  dashCooldown: 5,
  /** A guard spots foxes this close (px), unless a hedge or building is in the way. */
  sightRange: 160,
  /** …and notices them this close even around a corner. */
  hearRange: 36,
  /** Keeps following for this long after losing sight of a fox. */
  memorySeconds: 2.5,
  /** Distance (px) at which a guard catches a fox. */
  catchRadius: 12,
  /** The guard stands still this long after a catch. */
  gloatSeconds: 2.2,
  /** A caught fox can't move for this long… */
  stunSeconds: 0.5,
  /** …can't be caught again for this long… */
  immuneSeconds: 3.85,
  /** …and can't pick fruit up again for this long. */
  noPickupSeconds: 1,
  repathSeconds: 0.3,
} as const;

/** What a difficulty changes: how fast guards are and how well they track foxes. */
export type GuardAbility = Record<
  'patrolSpeed' | 'chaseSpeed' | 'dashSpeed' | 'dashSeconds' | 'dashCooldown' | 'sightRange' | 'hearRange' | 'memorySeconds',
  number
>;

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export const GUARD_ABILITY: Record<Difficulty, GuardAbility> = {
  /** Even a fully loaded fox leaves a dashing guard behind. */
  easy: { patrolSpeed: 40, chaseSpeed: 50, dashSpeed: 60, dashSeconds: 0.8, dashCooldown: 8, sightRange: 105, hearRange: 26, memorySeconds: 1 },
  /** A dash only keeps up with a fully loaded fox. */
  normal: { patrolSpeed: 44, chaseSpeed: 59, dashSpeed: 71, dashSeconds: 1, dashCooldown: 6.5, sightRange: 130, hearRange: 32, memorySeconds: 1.7 },
  hard: GUARD_TUNING,
};
