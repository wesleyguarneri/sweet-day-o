import assert from 'node:assert/strict';
import { test } from 'node:test';
import { invitedRoom, inviteLink, withoutRoom } from '../src/online/inviteLink.ts';

test('an invite link leads back to its room', () => {
  const link = inviteLink('https://example.com/?debug#x', 'BCDF');
  assert.equal(link, 'https://example.com/?room=BCDF');
  assert.equal(invitedRoom(link), 'BCDF');
  assert.equal(inviteLink('http://localhost:5173/game/', 'BCDF'), 'http://localhost:5173/game/?room=BCDF');
});

test('small letters are fine; ordinary and damaged links lead nowhere', () => {
  assert.equal(invitedRoom('https://example.com/?room=bcdf'), 'BCDF');
  for (const q of ['', '?room=', '?room=BCD', '?room=BCDFG', '?room=B1DF', '?room=%3Cb%3E1', '?other=BCDF']) assert.equal(invitedRoom(`https://example.com/${q}`), null, q);
});

test('only the room is taken out of the address', () => {
  assert.equal(withoutRoom('https://example.com/?debug=1&room=BCDF'), 'https://example.com/?debug=1');
  assert.equal(withoutRoom('https://example.com/?room=BCDF'), 'https://example.com/');
});
