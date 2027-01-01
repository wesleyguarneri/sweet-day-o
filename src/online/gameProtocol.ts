// What players' browsers tell each other during an online game (carried by
// the relay). The host runs the guards, fruit and clock and sends snapshots;
// each guest moves their own fox and reports where it is.
//
// Everything received is checked here, so a broken or tampered message is
// dropped instead of reaching the game.

import type { Direction } from '../characters/movement.ts';

export const FACINGS: readonly Direction[] = ['down', 'up', 'left', 'right'];

export interface Pose {
  x: number;
  y: number;
  facing: Direction;
  moving: boolean;
}

/** [slot, x, y, facing, moving, fruit carried, seconds immune] */
export type FoxRow = [number, number, number, number, number, number, number];
/** [x, y, facing, moving, chasing] */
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

export type HostMessage = BeginMessage | Snapshot;

export interface GuestMessage {
  k: 'fox';
  round: number;
  /** [x, y, facing, moving] */
  pose: [number, number, number, number];
  /** Shake button pressed here. */
  shake: boolean;
  /** …or, over a fruit, pressed to pick up the fruit with this id. */
  pick?: number;
}

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isRow = (v: unknown, length: number): boolean => Array.isArray(v) && v.length === length && v.every(isNumber);
const isRows = (v: unknown, length: number, max: number): boolean =>
  Array.isArray(v) && v.length <= max && v.every((r) => isRow(r, length));
const isFacing = (v: number): boolean => FACINGS[v] !== undefined;

export function readHostMessage(d: unknown): HostMessage | null {
  if (typeof d !== 'object' || d === null) return null;
  const m = d as Partial<Record<string, unknown>>;
  if (!isNumber(m.round)) return null;
  if (m.k === 'begin') {
    const ok = Array.isArray(m.slots) && m.slots.length <= 5 && m.slots.every((s) => [0, 1, 2, 3, 4].includes(s as number)) && isNumber(m.guards);
    return ok ? (d as BeginMessage) : null;
  }
  if (m.k !== 'state' || !isNumber(m.elapsed)) return null;
  if (m.outcome !== null && m.outcome !== 'foxes' && m.outcome !== 'guards') return null;
  if (!isRows(m.foxes, 7, 5) || !isRows(m.guards, 5, 5)) return null;
  const s = d as Snapshot;
  if (!s.foxes.every((r) => isFacing(r[3]) && r[5] >= 0 && r[5] <= 2000) || !s.guards.every((r) => isFacing(r[2]))) return null;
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
  return isRow(m.pose, 4) && isFacing((m.pose as number[])[2]) ? (d as GuestMessage) : null;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

export function packPose(p: Pose): [number, number, number, number] {
  return [round1(p.x), round1(p.y), FACINGS.indexOf(p.facing), p.moving ? 1 : 0];
}

export function unpackPose(x: number, y: number, facing: number, moving: number): Pose {
  return { x, y, facing: FACINGS[facing], moving: moving === 1 };
}
