// A browser's connection to one private room.

import { MAX_MEMBERS, RELAY_PATH, type ClientMessage, type JoinError, type RelayMessage } from './relayProtocol.ts';

export type RoomEnd = JoinError | 'unreachable' | 'host-left' | 'lost';

export interface RoomEvents {
  /** Joined, or somebody came or went. */
  changed(): void;
  /** Host: nobody can join or change number now; start the round. */
  locked(): void;
  message(from: number, data: unknown): void;
  /** The room is gone, or could not be joined. Never fires after leave(). */
  ended(reason: RoomEnd): void;
}

/** Set VITE_ONLINE_URL when the game is hosted apart from its server. */
function relayUrl(): string {
  const custom = import.meta.env.VITE_ONLINE_URL as string | undefined;
  return custom || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${RELAY_PATH}`;
}

export class OnlineRoom {
  code = '';
  /** This player's number (from 0); also their fox. */
  me = -1;
  host = -1;
  members: number[] = [];
  private readonly socket: WebSocket;
  private readonly events: RoomEvents;
  private done = false;
  private locking = false;

  /** Opens a new room, or joins the one with `code`. */
  constructor(code: string | null, events: RoomEvents) {
    this.events = events;
    this.socket = new WebSocket(relayUrl());
    this.socket.onopen = () => this.post(code === null ? { t: 'create' } : { t: 'join', code });
    this.socket.onmessage = (e) => this.receive(String(e.data));
    this.socket.onclose = () => this.end(this.joined ? 'lost' : 'unreachable');
  }

  get joined(): boolean {
    return this.me >= 0;
  }

  get isHost(): boolean {
    return this.joined && this.me === this.host;
  }

  send(data: unknown): void {
    this.post({ t: 'game', d: data });
  }

  /** Change to a free player number; `changed` follows if it worked. */
  pick(slot: number): void {
    this.post({ t: 'pick', slot });
  }

  /** Host: close the room for a round. `locked` follows once it is. */
  lock(): void {
    if (this.locking) return;
    this.locking = true;
    this.post({ t: 'lock', locked: true });
  }

  /** Host: let people join again. */
  unlock(): void {
    this.post({ t: 'lock', locked: false });
  }

  leave(): void {
    this.done = true;
    this.socket.close();
  }

  private post(m: ClientMessage): void {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(m));
  }

  private receive(text: string): void {
    if (this.done) return;
    const m = JSON.parse(text) as RelayMessage;
    switch (m.t) {
      case 'joined':
      case 'members':
        // A room server from before the limit was four may still let a fifth in.
        if (m.you >= MAX_MEMBERS) return this.end('full');
        if (m.t === 'joined') this.code = m.code;
        this.me = m.you;
        this.host = m.host;
        this.members = m.members;
        this.events.changed();
        break;
      case 'locked':
        this.locking = false;
        this.members = m.members;
        this.events.locked();
        break;
      case 'game':
        this.events.message(m.from, m.d);
        break;
      case 'error':
        this.end(m.reason);
        break;
      case 'closed':
        this.end('host-left');
        break;
    }
  }

  private end(reason: RoomEnd): void {
    if (this.done) return;
    this.leave();
    this.events.ended(reason);
  }
}
