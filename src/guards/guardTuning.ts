/** How the wolf guards behave, at their hardest. Foxes run at 71 to 94 px/s, depending on their load. */
export const GUARD_TUNING = {
  patrolSpeed: 50.3,
  /** Slower than a fox, unless it's fully loaded: running away in the open works… */
  chaseSpeed: 71.8,
  /** …but a guard that gets close makes a short dash, a little faster than most foxes. */
  dashSpeed: 88,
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
  easy: { patrolSpeed: 42, chaseSpeed: 52.5, dashSpeed: 63, dashSeconds: 0.8, dashCooldown: 8, sightRange: 105, hearRange: 26, memorySeconds: 1 },
  /** A dash only catches up with a fully loaded fox. */
  normal: { patrolSpeed: 46.2, chaseSpeed: 62, dashSpeed: 74.6, dashSeconds: 1, dashCooldown: 6.5, sightRange: 130, hearRange: 32, memorySeconds: 1.7 },
  hard: GUARD_TUNING,
};
