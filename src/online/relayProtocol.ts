// Messages between a browser and the room relay (server/relay.ts).

export const RELAY_PATH = '/online';
export const CODE_LENGTH = 4;
/** No vowels, so codes never spell words; no Y, which stands in for one. */
export const CODE_LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
/** One fox per person. */
export const MAX_MEMBERS = 4;

export type JoinError = 'not-found' | 'full' | 'playing' | 'busy';

export type ClientMessage =
  | { t: 'create' }
  | { t: 'join'; code: string }
  | { t: 'leave' }
  /** Change to a free player number (not during a round). */
  | { t: 'pick'; slot: number }
  /** Host only: stop or allow joining and changing numbers. */
  | { t: 'lock'; locked: boolean }
  /** Host → every guest; guest → host. */
  | { t: 'game'; d: unknown };

export type RelayMessage =
  /** `you`, `host` and `members` are player numbers, counted from 0. */
  | { t: 'joined'; code: string; you: number; host: number; members: number[] }
  | { t: 'members'; you: number; host: number; members: number[] }
  /** To the host: the room is locked with exactly these members. */
  | { t: 'locked'; members: number[] }
  | { t: 'error'; reason: JoinError }
  /** The host left. */
  | { t: 'closed' }
  | { t: 'game'; from: number; d: unknown };
