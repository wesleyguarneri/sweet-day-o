// Keeps an online round in step. The host sends what happened; guests apply
// it to their own copy of the orchard and report their fox.

import type { Rect } from '../collision/geometry.ts';
import type { FruitSystem } from '../fruit/FruitSystem.ts';
import type { Round } from '../game/Round.ts';
import type { GuardSquad } from '../guards/GuardSquad.ts';
import type { PlayerManager } from '../players/PlayerManager.ts';
import { type HostMessage, type Snapshot, packPose, readGuestMessage, readHostMessage, unpackPose } from './gameProtocol.ts';
import type { OnlineRoom } from './OnlineRoom.ts';

const SEND_SECONDS = 1 / 20;
/** Without news from the host for this long, the clock stops and guests are told. */
const STALE_SECONDS = 1.5;

export interface OnlineParts {
  players: PlayerManager;
  fruit: FruitSystem;
  guards: GuardSquad;
  round: Round;
  bounds: Rect;
}

export class OnlineGame {
  readonly room: OnlineRoom;
  private readonly parts: OnlineParts;
  private readonly onBegin: (slots: number[], guards: number) => void;
  private roundId = 0;
  private sendIn = 0;
  private sentFruit = -1;
  private quietFor = 0;
  private shakes: number[] = [];

  /** `onBegin` runs on guests when the host starts a round. */
  constructor(room: OnlineRoom, parts: OnlineParts, onBegin: (slots: number[], guards: number) => void) {
    this.room = room;
    this.parts = parts;
    this.onBegin = onBegin;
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
    this.shakes = [];
    this.room.send({ k: 'begin', round: this.roundId, slots, guards } satisfies HostMessage);
  }

  /** Slots of the guests who pressed shake since the last call. */
  takeShakes(): number[] {
    const taken = this.shakes;
    this.shakes = [];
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
    const [x, y, facing, moving] = m.pose;
    if (x < b.x || y < b.y || x > b.x + b.w || y > b.y + b.h) return;
    this.parts.players.setRemotePose(slot, unpackPose(x, y, facing, moving));
    if (m.shake) this.shakes.push(slot);
  }

  // --- guest --------------------------------------------------------------------

  /** Is the host still sending? */
  get stale(): boolean {
    return !this.room.isHost && this.quietFor > STALE_SECONDS;
  }

  guestUpdate(dt: number, shook: boolean): void {
    this.quietFor += dt;
    if (!this.stale) this.parts.round.elapsed += dt; // keeps the clock smooth between snapshots
    this.sendIn -= dt;
    const me = this.parts.players.players.find((p) => p.index === this.room.me);
    if (!me || (this.sendIn > 0 && !shook)) return;
    this.sendIn = SEND_SECONDS;
    this.room.send({ k: 'fox', round: this.roundId, pose: packPose(me.character.motor), shake: shook });
  }

  private fromHost(m: HostMessage): void {
    this.quietFor = 0;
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
    for (const [slot, x, y, facing, moving, carried, immune] of m.foxes) {
      players.applyRemote(slot, unpackPose(x, y, facing, moving), carried, immune);
    }
    guards.mirror(m.guards);
    if (m.fruit) fruit.mirror(m.fruit, players.players.map((p) => p.character));
    round.outcome = m.outcome;
  }
}
