import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import { attachRelay } from '../server/relay.ts';
import { packPose, readGuestMessage, readHostMessage, unpackPose } from '../src/online/gameProtocol.ts';
import { CODE_LETTERS, MAX_MEMBERS, type RelayMessage } from '../src/online/relayProtocol.ts';

let server: Server;
let relay: ReturnType<typeof attachRelay>;
let url = '';
before(async () => {
  server = createServer();
  relay = attachRelay(server);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  url = `ws://127.0.0.1:${(server.address() as AddressInfo).port}/online`;
});
after(() => {
  relay.close();
  server.close();
});

class Peer {
  readonly inbox: RelayMessage[] = [];
  readonly socket = new WebSocket(url);
  closed = false;
  constructor() {
    this.socket.on('message', (d) => this.inbox.push(JSON.parse(String(d))));
    this.socket.on('close', () => (this.closed = true));
  }
  async send(m: unknown) {
    if (this.socket.readyState !== WebSocket.OPEN) await new Promise((r) => this.socket.once('open', r));
    this.socket.send(typeof m === 'string' ? m : JSON.stringify(m));
  }
  async next<T extends RelayMessage['t']>(t: T): Promise<Extract<RelayMessage, { t: T }>> {
    for (let i = 0; i < 200; i++) {
      const at = this.inbox.findIndex((m) => m.t === t);
      if (at >= 0) return this.inbox.splice(at, 1)[0] as Extract<RelayMessage, { t: T }>;
      await new Promise((r) => setTimeout(r, 5));
    }
    throw new Error(`no "${t}" message; got ${JSON.stringify(this.inbox)}`);
  }
}
async function host() {
  const p = new Peer();
  await p.send({ t: 'create' });
  return { p, code: (await p.next('joined')).code };
}
async function guest(code: string) {
  const p = new Peer();
  await p.send({ t: 'join', code });
  return p;
}

test('a room has a four-letter code; friends join with it in any case', async () => {
  const { p, code } = await host();
  assert.match(code, new RegExp(`^[${CODE_LETTERS}]{4}$`));
  const g = await guest(code.toLowerCase());
  assert.deepEqual(await g.next('joined'), { t: 'joined', code, you: 1, host: 0, members: [0, 1] });
  assert.deepEqual((await p.next('members')).members, [0, 1]);
});

test('wrong codes, full rooms and rooms mid-round are refused', async () => {
  const lost = await guest('AAAA');
  assert.equal((await lost.next('error')).reason, 'not-found');
  assert.equal(MAX_MEMBERS, 4);
  const { p, code } = await host();
  for (let i = 1; i < MAX_MEMBERS; i++) assert.equal((await (await guest(code)).next('joined')).you, i);
  assert.equal((await (await guest(code)).next('error')).reason, 'full');
  const other = await host();
  await other.p.send({ t: 'lock', locked: true });
  await other.p.send({ t: 'game', d: 0 }); // order is kept, so the lock is in place once this round-trips
  await new Promise((r) => setTimeout(r, 30));
  assert.equal((await (await guest(other.code)).next('error')).reason, 'playing');
  await other.p.send({ t: 'lock', locked: false });
  await new Promise((r) => setTimeout(r, 30));
  assert.equal((await (await guest(other.code)).next('joined')).you, 1);
  p.socket.close();
});

test('game messages go host → guests and guest → host only, and never to other rooms', async () => {
  const a = await host();
  const b = await host();
  const g1 = await guest(a.code);
  const g2 = await guest(a.code);
  await g1.next('joined');
  await g2.next('joined');
  await a.p.send({ t: 'game', d: 'hello' });
  assert.deepEqual(await g1.next('game'), { t: 'game', from: 0, d: 'hello' });
  assert.deepEqual(await g2.next('game'), { t: 'game', from: 0, d: 'hello' });
  await g2.send({ t: 'game', d: 'hi' });
  assert.deepEqual(await a.p.next('game'), { t: 'game', from: 2, d: 'hi' });
  await g1.send({ t: 'lock', locked: true }); // guests can't lock
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(g1.inbox.filter((m) => m.t === 'game').length, 0);
  assert.equal(b.p.inbox.length, 0);
  assert.equal((await (await guest(a.code)).next('joined')).you, 3);
});

test('a leaving guest frees a slot; a leaving host closes the room', async () => {
  const { p, code } = await host();
  const g1 = await guest(code);
  const g2 = await guest(code);
  await g2.next('joined');
  g1.socket.close();
  for (;;) if ((await g2.next('members')).members.join() === '0,2') break;
  assert.equal((await (await guest(code)).next('joined')).you, 1);
  p.socket.close();
  await g2.next('closed');
  assert.equal((await (await guest(code)).next('error')).reason, 'not-found');
});

test('players choose a free number before the round; the host stays the host', async () => {
  const { p, code } = await host();
  const g = await guest(code);
  await g.next('joined');
  await p.next('members');
  await g.send({ t: 'pick', slot: 0 }); // taken
  for (const slot of [5, -1, 1.5, 'x', null]) await g.send({ t: 'pick', slot });
  await p.send({ t: 'pick', slot: 3 });
  assert.deepEqual(await g.next('members'), { t: 'members', you: 1, host: 3, members: [1, 3] });
  assert.deepEqual(await p.next('members'), { t: 'members', you: 3, host: 3, members: [1, 3] });
  await g.send({ t: 'pick', slot: 0 });
  assert.deepEqual(await g.next('members'), { t: 'members', you: 0, host: 3, members: [0, 3] });
  await p.next('members');
  await g.send({ t: 'game', d: 'hi' });
  assert.deepEqual(await p.next('game'), { t: 'game', from: 0, d: 'hi' });
  await p.send({ t: 'game', d: 'yo' });
  assert.deepEqual(await g.next('game'), { t: 'game', from: 3, d: 'yo' });
  await p.send({ t: 'lock', locked: true });
  assert.deepEqual((await p.next('locked')).members, [0, 3]);
  await g.send({ t: 'pick', slot: 1 }); // too late
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(g.inbox.length, 0);
  p.socket.close();
  await g.next('closed');
});

test('garbage is ignored, and guessing or flooding gets disconnected', async () => {
  const { p } = await host();
  for (const junk of ['nope', 'null', '[]', '{"t":"join","code":5}', '{"t":"??"}']) await p.send(junk);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(p.closed, false);
  const guesser = new Peer();
  for (let i = 0; i < 20; i++) await guesser.send({ t: 'join', code: 'AAAA' });
  const flooder = new Peer();
  for (let i = 0; i < 400; i++) await flooder.send({ t: 'nothing' });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(guesser.closed, true);
  assert.equal(flooder.closed, true);
});

test('game messages are checked before use', () => {
  const pose = { x: 12.34, y: 5, facing: 'left', moving: true, effort: null } as const;
  assert.deepEqual(unpackPose(...packPose(pose)), { ...pose, x: 12.3 });
  for (const effort of ['shake', 'heave'] as const) assert.deepEqual(unpackPose(...packPose({ ...pose, x: 1, moving: false, effort })), { ...pose, x: 1, moving: false, effort });
  const fox = { k: 'fox', round: 1, pose: [1, 2, 0, 1], shake: false };
  assert.ok(readGuestMessage(fox));
  assert.ok(readGuestMessage({ ...fox, pick: 12 }));
  assert.ok(readGuestMessage({ ...fox, drop: true }));
  for (const bad of [null, 3, {}, { ...fox, pose: [1, 2, 9, 1] }, { ...fox, pose: [1, 2, 0, 4] }, { ...fox, pose: [1, 'x', 0, 1] }, { ...fox, pose: [1] }, { ...fox, shake: 1 }, { ...fox, pick: 'x' }, { ...fox, pick: null }, { ...fox, drop: false }, { ...fox, drop: 9 }]) {
    assert.equal(readGuestMessage(bad), null);
  }
  assert.ok(readHostMessage({ k: 'lobby', difficulty: 'easy' }));
  for (const difficulty of ['brutal', 1, undefined]) assert.equal(readHostMessage({ k: 'lobby', difficulty }), null);
  const state = { k: 'state', round: 1, elapsed: 2, outcome: null, foxes: [[0, 1, 2, 0, 1, 5, 0]], guards: [[1, 2, 3, 0, 1]], fruit: { trees: [255], loose: [[1, 0, 1, 2, 3, 4]] } };
  assert.ok(readHostMessage(state));
  assert.ok(readHostMessage({ k: 'begin', round: 1, slots: [0, 3], guards: 1 }));
  for (const bad of [
    { ...state, outcome: 'me' }, { ...state, foxes: [[0, 1]] }, { ...state, foxes: [[0, 1, 2, 0, 1, 1e9, 0]] }, { ...state, guards: 'x' },
    { ...state, fruit: null }, { ...state, fruit: { trees: [1], loose: [[NaN, 0, 0, 0, 0, 0]] } }, { k: 'begin', round: 1, slots: [7], guards: 1 },
  ]) {
    assert.equal(readHostMessage(bad), null, JSON.stringify(bad));
  }
});
