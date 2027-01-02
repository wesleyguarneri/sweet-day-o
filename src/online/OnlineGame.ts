// Keeps an online round in step. The host sends what happened; guests apply
// it to their own copy of the orchard and report their fox.

import type { Sounds } from '../audio/Sounds.ts';
import type { Rect } from '../collision/geometry.ts';
import type { FruitSystem } from '../fruit/FruitSystem.ts';
import type { Round } from '../game/Round.ts';
import type { GuardSquad } from '../guards/GuardSquad.ts';
import type { Difficulty } from '../guards/guardTuning.ts';
import type { PlayerManager } from '../players/PlayerManager.ts';
import { type GuestMessage, type HostMessage, type Snapshot, packPose, readGuestMessage, readHostMessage, unpackPose } from './gameProtocol.ts';
import type { OnlineRoom } from './OnlineRoom.ts';

const SEND_SECONDS = 1 / 20;
/** Without news from the host for this long, the clock stops and guests are told. */
const STALE_SECONDS = 1.5;

export interface OnlineParts {
  players: PlayerManager;
  fruit: FruitSystem;
  guards: GuardSquad;
  round: Round;
  sounds: Sounds;
  bounds: Rect;
}

/** A guest's action button, pressed at (x, y). */
export interface GuestPress {
  slot: number;
  x: number;
  y: number;
  press: Press;
}

/** One press of the action button: shake, pick up the fruit with an id, or drop all but `keep`. */
export type Press = { do: 'shake' } | { do: 'pickup'; id: number } | { do: 'drop'; keep: number };

export class OnlineGame {
  readonly room: OnlineRoom;
  private readonly parts: OnlineParts;
  private readonly onBegin: (slots: number[], guards: number) => void;
  private readonly onLobby: () => void;
  /** Guest: the difficulty the host has chosen, once known. */
  hostDifficulty: Difficulty | null = null;
  private roundId = 0;
  private sendIn = 0;
  private sentFruit = -1;
  private quietFor = 0;
  private presses: GuestPress[] = [];

  /** `onBegin` runs on guests when the host starts a round, `onLobby` when the host changes a choice. */
  constructor(room: OnlineRoom, parts: OnlineParts, onBegin: (slots: number[], guards: number) => void, onLobby: () => void) {
    this.room = room;
    this.parts = parts;
    this.onBegin = onBegin;
    this.onLobby = onLobby;
  }

  receive(from: number, data: unknown): void {
    if (this.room.isHost) {
      this.fromGuest(from, data);
      return;
    }
    const m = from === this.room.host ? readHostMessage(data) : null;
    if (m) this.fromHost(m);
  }

  // --- host ---------------------------------------------------------------------

  /** Announce a round (the room must be locked). Guests' reports from earlier rounds are ignored from now on. */
  hostBegin(slots: number[], guards: number): void {
    this.roundId++;
    this.sentFruit = -1;
    this.sendIn = 0;
    this.presses = [];
    this.room.send({ k: 'begin', round: this.roundId, slots, guards } satisfies HostMessage);
  }

  /** Show everyone in the waiting room the host's choice. */
  shareDifficulty(difficulty: Difficulty): void {
    if (this.room.isHost) this.room.send({ k: 'lobby', difficulty } satisfies HostMessage);
  }

  /** Every time a guest pressed their action button since the last call. */
  takePresses(): GuestPress[] {
    const taken = this.presses;
    this.presses = [];
    return taken;
  }

  /** Send a snapshot if one is due; always when the round has just ended. */
  hostUpdate(dt: number): void {
    const { players, fruit, guards, round } = this.parts;
    this.sendIn -= dt;
    if (this.sendIn > 0 && !round.over) return;
    this.sendIn = SEND_SECONDS;
    const snapshot: Snapshot = {
      k: 'state',
      round: this.roundId,
      elapsed: Math.round(round.elapsed * 100) / 100,
      outcome: round.outcome,
      foxes: players.players.map((p) => [p.index, ...packPose(p.character.motor), p.basket.length, Math.round(p.immune * 100) / 100]),
      guards: guards.guards.map((g) => [...packPose(g.character.motor), g.brain.state === 'chase' && !round.over ? 1 : 0]),
    };
    if (fruit.revision !== this.sentFruit) {
      snapshot.fruit = fruit.rows();
      this.sentFruit = fruit.revision;
    }
    this.room.send(snapshot);
    if (round.over) this.room.unlock();
  }

  private fromGuest(slot: number, data: unknown): void {
    const m = readGuestMessage(data);
    const b = this.parts.bounds;
    if (!m || m.round !== this.roundId || this.parts.round.over) return;
    const [x, y, facing, motion] = m.pose;
    if (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) return;
    this.parts.players.setRemotePose(slot, unpackPose(x, y, facing, motion));
    if (m.pick !== undefined) this.presses.push({ slot, x, y, press: { do: 'pickup', id: m.pick } });
    else if (m.drop !== undefined) this.presses.push({ slot, x, y, press: { do: 'drop', keep: m.drop } });
    else if (m.shake) this.presses.push({ slot, x, y, press: { do: 'shake' } });
  }

  // --- guest --------------------------------------------------------------------

  /** Is the host still sending? */
  get stale(): boolean {
    return !this.room.isHost && this.quietFor > STALE_SECONDS;
  }

  guestUpdate(dt: number, press: Press | null): void {
    this.quietFor += dt;
    if (!this.stale) this.parts.round.elapsed += dt; // keeps the clock smooth between snapshots
    this.sendIn -= dt;
    const me = this.parts.players.players.find((p) => p.index === this.room.me);
    if (!me || (this.sendIn > 0 && press === null)) return;
    this.sendIn = SEND_SECONDS;
    const message: GuestMessage = { k: 'fox', round: this.roundId, pose: packPose(me.character.motor), shake: press?.do === 'shake' };
    if (press?.do === 'pickup') message.pick = press.id;
    if (press?.do === 'drop') message.drop = press.keep;
    this.room.send(message);
  }

  private fromHost(m: HostMessage): void {
    this.quietFor = 0;
    if (m.k === 'lobby') {
      this.hostDifficulty = m.difficulty;
      this.onLobby();
      return;
    }
    if (m.k === 'begin') {
      if (!m.slots.includes(this.room.me)) return;
      this.roundId = m.round;
      this.sendIn = 0;
      this.onBegin(m.slots, m.guards);
      return;
    }
    const { players, fruit, guards, round } = this.parts;
    if (m.round !== this.roundId || round.over) return;
    round.elapsed = m.elapsed;
    for (const p of [...players.players]) if (!m.foxes.some((f) => f[0] === p.index)) players.remove(p.index);
    for (const [slot, x, y, facing, motion, carried, immune] of m.foxes) {
      if (players.applyRemote(slot, unpackPose(x, y, facing, motion), carried, immune)) this.parts.sounds.play('caught', { x, y });
    }
    guards.mirror(m.guards);
    if (m.fruit) fruit.mirror(m.fruit, players.players.map((p) => p.character));
    round.outcome = m.outcome;
  }
}
