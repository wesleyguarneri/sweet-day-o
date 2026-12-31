// A browser's connection to one private room.

import { RELAY_PATH, type ClientMessage, type JoinError, type RelayMessage } from './relayProtocol.ts';

export type RoomEnd = JoinError | 'unreachable' | 'host-left' | 'lost';

export interface RoomEvents {
  /** Joined, or somebody came or went. */
  changed(): void;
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
  /** This player's slot; also their fox. The host is slot 0. */
  me = -1;
  members: number[] = [];
  private readonly socket: WebSocket;
  private readonly events: RoomEvents;
  private done = false;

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
    return this.me === 0;
  }

  send(data: unknown): void {
    this.post({ t: 'game', d: data });
  }

  /** Host only: may new people join right now? */
  setLocked(locked: boolean): void {
    this.post({ t: 'lock', locked });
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
        this.code = m.code;
        this.me = m.you;
        this.members = m.members;
        this.events.changed();
        break;
      case 'members':
        this.members = m.members;
        this.events.changed();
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
