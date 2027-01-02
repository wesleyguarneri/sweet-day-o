// Links that open the game and go straight into a room: …/?room=BCDF

import { CODE_LENGTH } from './relayProtocol.ts';

const PARAM = 'room';

/** The link to share for a room, from the address the game is open at. */
export function inviteLink(address: string, code: string): string {
  const url = new URL(address);
  return `${url.origin}${url.pathname}?${PARAM}=${code}`;
}

/** The room a link leads to, or null if it's an ordinary link (or a damaged one). */
export function invitedRoom(address: string): string | null {
  const code = new URL(address).searchParams.get(PARAM)?.trim().toUpperCase() ?? '';
  return code.length === CODE_LENGTH && /^[A-Z]+$/.test(code) ? code : null;
}

/** The same address without the room, so that reloading later doesn't go back to it. */
export function withoutRoom(address: string): string {
  const url = new URL(address);
  url.searchParams.delete(PARAM);
  return url.href;
}
