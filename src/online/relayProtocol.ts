// Messages between a browser and the room relay (server/relay.ts).

export const RELAY_PATH = '/online';
export const CODE_LENGTH = 4;
/** No vowels, so codes never spell words; no Y, which stands in for one. */
export const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
/** One fox per person. */
export const MAX_MEMBERS = 5;

export type JoinError = 'not-found' | 'full' | 'playing' | 'busy';

export type ClientMessage =
  | { t: 'create' }
  | { t: 'join'; code: string }
  | { t: 'leave' }
  /** Host only: stop or allow new people joining. */
  | { t: 'lock'; locked: boolean }
  /** Host → every guest; guest → host. */
  | { t: 'game'; d: unknown };

export type RelayMessage =
  | { t: 'joined'; code: string; you: number; members: number[] }
  | { t: 'members'; members: number[] }
  | { t: 'error'; reason: JoinError }
  /** The host left. */
  | { t: 'closed' }
  | { t: 'game'; from: number; d: unknown };
