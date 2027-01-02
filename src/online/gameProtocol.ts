// What players' browsers tell each other during an online game (carried by
// the relay). The host runs the guards, fruit and clock and sends snapshots;
// each guest moves their own fox and reports where it is.
//
// Everything received is checked here, so a broken or tampered message is
// dropped instead of reaching the game.

import type { Effort } from '../characters/CharacterMotor.ts';
import { DIFFICULTIES, type Difficulty } from '../guards/guardTuning.ts';
import type { Direction } from '../characters/movement.ts';

import { MAX_MEMBERS } from './relayProtocol.ts';

export const FACINGS: readonly Direction[] = ['down', 'up', 'left', 'right'];

export interface Pose {
  x: number;
  y: number;
  facing: Direction;
  moving: boolean;
  effort: Effort | null;
}

/** What a character is doing, as sent: 0 standing, 1 walking, 2 shaking a tree, 3 struggling with a great tree. */
const MOTIONS: readonly (Effort | 'stand' | 'walk')[] = ['stand', 'walk', 'shake', 'heave'];

/** [slot, x, y, facing, motion, fruit carried, seconds immune] */
export type FoxRow = [number, number, number, number, number, number, number];
/** [x, y, facing, motion, chasing] */
export type GuardRow = [number, number, number, number, number];
/** [id, fruit kind, landing x, y, falling from x, y] */
export type LooseRow = [number, number, number, number, number, number];

export interface FruitRows {
  /** One bitmask per tree: which spots have fruit. */
  trees: number[];
  /** Fruit falling or on the ground. */
  loose: LooseRow[];
}

export interface BeginMessage {
  k: 'begin';
  round: number;
  slots: number[];
  guards: number;
}

export interface Snapshot {
  k: 'state';
  round: number;
  elapsed: number;
  outcome: 'foxes' | 'guards' | null;
  foxes: FoxRow[];
  guards: GuardRow[];
  /** Only sent when something changed. */
  fruit?: FruitRows;
}

/** Waiting for a round: what the host has chosen. */
export interface LobbyMessage {
  k: 'lobby';
  difficulty: Difficulty;
}

export type HostMessage = BeginMessage | Snapshot | LobbyMessage;

export interface GuestMessage {
  k: 'fox';
  round: number;
  /** [x, y, facing, motion] */
  pose: [number, number, number, number];
  /** Shake button pressed here. */
  shake: boolean;
  /** …or, over a fruit, pressed to pick up the fruit with this id. */
  pick?: number;
  /** …or pressed to drop one fruit. */
  drop?: true;
}

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isRow = (v: unknown, length: number): boolean => Array.isArray(v) && v.length === length && v.every(isNumber);
const isRows = (v: unknown, length: number, max: number): boolean =>
  Array.isArray(v) && v.length <= max && v.every((r) => isRow(r, length));
const isFacing = (v: number): boolean => FACINGS[v] !== undefined;
const isMotion = (v: number): boolean => MOTIONS[v] !== undefined;

export function readHostMessage(d: unknown): HostMessage | null {
  if (typeof d !== 'object' || d === null) return null;
  const m = d as Partial<Record<string, unknown>>;
  if (m.k === 'lobby') return DIFFICULTIES.some((x) => x === m.difficulty) ? (d as LobbyMessage) : null;
  if (!isNumber(m.round)) return null;
  if (m.k === 'begin') {
    const ok = Array.isArray(m.slots) && m.slots.length <= MAX_MEMBERS && m.slots.every((s) => Number.isInteger(s) && s >= 0 && s < MAX_MEMBERS) && isNumber(m.guards);
    return ok ? (d as BeginMessage) : null;
  }
  if (m.k !== 'state' || !isNumber(m.elapsed)) return null;
  if (m.outcome !== null && m.outcome !== 'foxes' && m.outcome !== 'guards') return null;
  if (!isRows(m.foxes, 7, MAX_MEMBERS) || !isRows(m.guards, 5, 5)) return null;
  const s = d as Snapshot;
  if (!s.foxes.every((r) => isFacing(r[3]) && isMotion(r[4]) && r[5] >= 0 && r[5] <= 2000) || !s.guards.every((r) => isFacing(r[2]) && isMotion(r[3]))) return null;
  if (s.fruit !== undefined) {
    const f = s.fruit as Partial<FruitRows> | null;
    if (!f || !Array.isArray(f.trees) || !f.trees.every(isNumber) || !isRows(f.loose, 6, 2000)) return null;
  }
  return s;
}

export function readGuestMessage(d: unknown): GuestMessage | null {
  if (typeof d !== 'object' || d === null) return null;
  const m = d as Partial<GuestMessage>;
  if (m.k !== 'fox' || !isNumber(m.round) || typeof m.shake !== 'boolean') return null;
  if (m.pick !== undefined && !isNumber(m.pick)) return null;
  if (m.drop !== undefined && m.drop !== true) return null;
  return isRow(m.pose, 4) && isFacing((m.pose as number[])[2]) && isMotion((m.pose as number[])[3]) ? (d as GuestMessage) : null;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function packPose(p: Pose): [number, number, number, number] {
  return [round1(p.x), round1(p.y), FACINGS.indexOf(p.facing), MOTIONS.indexOf(p.effort ?? (p.moving ? 'walk' : 'stand'))];
}

export function unpackPose(x: number, y: number, facing: number, motion: number): Pose {
  const m = MOTIONS[motion];
  return { x, y, facing: FACINGS[facing], moving: m === 'walk', effort: m === 'shake' || m === 'heave' ? m : null };
}
