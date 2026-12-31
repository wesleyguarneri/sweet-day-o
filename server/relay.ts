// Private rooms for online play. The relay knows nothing about the game: it
// hands out room codes, tracks who is in each room, and passes messages
// between the host (whose browser runs the game) and the guests.

import { randomInt } from 'node:crypto';
import type { Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocket, WebSocketServer } from 'ws';
import { CODE_LETTERS, CODE_LENGTH, MAX_MEMBERS, RELAY_PATH, type ClientMessage, type RelayMessage } from '../src/online/relayProtocol.ts';

const MAX_ROOMS = 1000;
const MAX_MESSAGE_BYTES = 64 * 1024;
const MAX_MESSAGES_PER_SECOND = 150;
/** Wrong codes allowed per connection, so codes can't be guessed in bulk. */
const MAX_WRONG_CODES = 20;
const HEARTBEAT_MS = 20_000;

interface Room {
  code: string;
  locked: boolean;
  /** Slot → connection. Slot 0 is the host. */
  members: Map<number, Client>;
}

interface Client {
  socket: WebSocket;
  room: Room | null;
  slot: number;
  alive: boolean;
  wrongCodes: number;
  windowStart: number;
  messages: number;
}

/** Serve rooms on `server` at RELAY_PATH. Other upgrade requests are left alone. */
export function attachRelay(server: Server): { rooms: ReadonlyMap<string, unknown>; close(): void } {
  const rooms = new Map<string, Room>();
  const clients = new Set<Client>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MESSAGE_BYTES });

  const send = (c: Client, m: RelayMessage) => {
    if (c.socket.readyState === WebSocket.OPEN) c.socket.send(JSON.stringify(m));
  };
  const slots = (room: Room) => [...room.members.keys()].sort((a, b) => a - b);

  const leave = (c: Client) => {
    const room = c.room;
    if (!room) return;
    c.room = null;
    room.members.delete(c.slot);
    if (c.slot === 0) {
      // The game runs on the host's computer, so the room ends with them.
      rooms.delete(room.code);
      for (const m of room.members.values()) {
        m.room = null;
        send(m, { t: 'closed' });
      }
      return;
    }
    for (const m of room.members.values()) send(m, { t: 'members', members: slots(room) });
  };

  const enter = (c: Client, room: Room, slot: number) => {
    c.room = room;
    c.slot = slot;
    room.members.set(slot, c);
    send(c, { t: 'joined', code: room.code, you: slot, members: slots(room) });
    for (const m of room.members.values()) if (m !== c) send(m, { t: 'members', members: slots(room) });
  };

  const create = (c: Client) => {
    if (c.room) return;
    if (rooms.size >= MAX_ROOMS) return send(c, { t: 'error', reason: 'busy' });
    let code: string;
    do code = Array.from({ length: CODE_LENGTH }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
    while (rooms.has(code));
    const room: Room = { code, locked: false, members: new Map() };
    rooms.set(code, room);
    enter(c, room, 0);
  };

  const join = (c: Client, code: string) => {
    if (c.room) return;
    const room = rooms.get(code.toUpperCase());
    if (!room) {
      send(c, { t: 'error', reason: 'not-found' });
      if (++c.wrongCodes >= MAX_WRONG_CODES) c.socket.close(1008, 'too many wrong codes');
      return;
    }
    if (room.locked) return send(c, { t: 'error', reason: 'playing' });
    let slot = 0;
    while (room.members.has(slot)) slot++;
    if (slot >= MAX_MEMBERS) return send(c, { t: 'error', reason: 'full' });
    enter(c, room, slot);
  };

  const receive = (c: Client, text: string) => {
    let m: ClientMessage;
    try {
      m = JSON.parse(text) as ClientMessage;
    } catch {
      return;
    }
    if (typeof m !== 'object' || m === null) return;
    if (m.t === 'create') create(c);
    else if (m.t === 'join') join(c, typeof m.code === 'string' ? m.code : '');
    else if (m.t === 'leave') leave(c);
    else if (m.t === 'lock' && c.room && c.slot === 0) c.room.locked = m.locked === true;
    else if (m.t === 'game' && c.room) {
      const out: RelayMessage = { t: 'game', from: c.slot, d: m.d };
      if (c.slot !== 0) {
        const host = c.room.members.get(0);
        if (host) send(host, out);
        return;
      }
      for (const [slot, member] of c.room.members) if (slot !== 0) send(member, out);
    }
  };

  wss.on('connection', (socket) => {
    const c: Client = { socket, room: null, slot: -1, alive: true, wrongCodes: 0, windowStart: 0, messages: 0 };
    clients.add(c);
    socket.on('pong', () => (c.alive = true));
    socket.on('message', (data) => {
      const now = Date.now();
      if (now - c.windowStart > 1000) {
        c.windowStart = now;
        c.messages = 0;
      }
      if (++c.messages > MAX_MESSAGES_PER_SECOND) return socket.close(1008, 'too many messages');
      receive(c, String(data));
    });
    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      leave(c);
      clients.delete(c);
    });
  });

  // Notice connections that vanished without saying goodbye.
  const heartbeat = setInterval(() => {
    for (const c of clients) {
      if (!c.alive) {
        c.socket.terminate();
        continue;
      }
      c.alive = false;
      c.socket.ping();
    }
  }, HEARTBEAT_MS);
  heartbeat.unref();

  server.on('upgrade', (req, socket: Duplex, head) => {
    if ((req.url ?? '').split('?')[0] !== RELAY_PATH) return;
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  return {
    rooms,
    close() {
      clearInterval(heartbeat);
      for (const c of clients) c.socket.terminate();
      wss.close();
    },
  };
}
