// Every full-screen menu: title, settings, "how many foxes?", online
// rooms and the result screen (markup in index.html). Works with the mouse, and with any control
// set: move to choose, shake to confirm.

import { type Outcome, ROUND_SECONDS } from '../game/Round.ts';
import type { Settings } from '../game/settings.ts';
import { CODE_LENGTH } from '../online/relayProtocol.ts';
import { PLAYER_COLORS } from '../players/playerColors.ts';
import { byId } from './dom.ts';

export type MenuScreen = 'title' | 'settings' | 'foxes' | 'online' | 'lobby' | 'result';
const SCREENS: readonly MenuScreen[] = ['title', 'settings', 'foxes', 'online', 'lobby', 'result'];

export interface MenuActions {
  /** Start a new game with this many foxes. */
  start(foxes: number): void;
  playAgain(): void;
  toTitle(): void;
  settingsChanged(settings: Settings): void;
  createRoom(): void;
  joinRoom(code: string): void;
  /** Host: start the first round. */
  startOnline(): void;
  leaveRoom(): void;
  /** The code box gained or lost focus: letters must go to it, not the game. */
  typing(active: boolean): void;
}

export interface RoundResult {
  outcome: Outcome;
  fruit: number;
  goal: number;
  foxes: number;
  guards: boolean;
  /** Online guests wait for the host to choose. */
  waitForHost: boolean;
}

export interface LobbyView {
  code: string;
  members: readonly number[];
  me: number;
}

export class Menus {
  private current: MenuScreen | null = null;
  private readonly codeInput = byId<HTMLInputElement>('room-code');
  private readonly guardsToggle = byId<HTMLButtonElement>('guards-toggle');

  constructor(settings: Settings, actions: MenuActions) {
    const on = (id: string, fn: () => void) => (byId<HTMLButtonElement>(id).onclick = fn);
    on('start-game', () => this.show('foxes'));
    on('open-settings', () => this.show('settings'));
    on('settings-back', () => this.show('title'));
    on('foxes-back', () => this.show('title'));
    on('play-again', () => actions.playAgain());
    on('to-menu', () => actions.toTitle());
    for (const b of byId('fox-counts').querySelectorAll('button')) b.onclick = () => actions.start(Number(b.value));

    on('play-online', () => this.showOnline(''));
    on('create-room', () => actions.createRoom());
    on('online-back', () => {
      actions.leaveRoom();
      this.show('title');
    });
    on('lobby-start', () => actions.startOnline());
    on('lobby-leave', () => actions.leaveRoom());
    byId<HTMLFormElement>('join-form').onsubmit = (e) => {
      e.preventDefault();
      const code = this.codeInput.value;
      if (code.length === CODE_LENGTH) actions.joinRoom(code);
      else this.setOnlineStatus(`Room codes have ${CODE_LENGTH} letters.`);
    };
    this.codeInput.oninput = () => {
      this.codeInput.value = this.codeInput.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, CODE_LENGTH);
    };
    this.codeInput.onfocus = () => actions.typing(true);
    this.codeInput.onblur = () => actions.typing(false);
    this.codeInput.onkeydown = (e) => {
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      this.moveFocus(step);
    };

    const showGuards = () => {
      this.guardsToggle.setAttribute('aria-checked', String(settings.guards));
      byId('guards-state').textContent = settings.guards ? 'On' : 'Off';
    };
    this.guardsToggle.onclick = () => {
      settings.guards = !settings.guards;
      showGuards();
      actions.settingsChanged(settings);
    };
    showGuards();
  }

  show(screen: MenuScreen): void {
    this.current = screen;
    for (const s of SCREENS) byId(`menu-${s}`).hidden = s !== screen;
    byId('menu').hidden = false;
    // The title screen has its own large logo.
    document.body.classList.toggle('in-menu', screen !== 'result');
    this.controls()[0]?.focus();
  }

  showing(screen: MenuScreen): boolean {
    return this.current === screen;
  }

  /** The create/join screen, with a message such as why a room ended. */
  showOnline(status: string): void {
    this.codeInput.value = '';
    this.show('online');
    this.setOnlineStatus(status);
  }

  setOnlineStatus(status: string): void {
    byId('online-status').textContent = status;
  }

  showLobby(view: LobbyView): void {
    const host = view.me === 0;
    byId('lobby-code').textContent = view.code;
    byId('lobby-foxes').replaceChildren(
      ...view.members.map((slot) => {
        const li = document.createElement('li');
        const notes = [slot === view.me ? 'you' : '', slot === 0 ? 'host' : ''].filter(Boolean).join(', ');
        li.textContent = `P${slot + 1}${notes ? ` (${notes})` : ''}`;
        li.style.borderColor = `#${PLAYER_COLORS[slot].main.toString(16).padStart(6, '0')}`;
        return li;
      }),
    );
    byId('lobby-start').hidden = !host;
    byId('lobby-hint').textContent = host
      ? 'Share the code, then start when everyone is here.'
      : 'Waiting for the host to start… Any of the controls below will move your fox.';
    if (this.current !== 'lobby') this.show('lobby');
  }

  showResult(r: RoundResult): void {
    const won = r.outcome === 'foxes';
    byId('result-title').textContent = won ? 'Congratulations!' : r.guards ? 'The guards win!' : "Time's up!";
    const who = r.foxes > 1 ? `Together, your ${r.foxes} foxes` : 'You';
    byId('result-message').textContent = won
      ? `${who} gathered ${r.fruit} fruit!`
      : `${who} had ${r.fruit} of ${r.goal} fruit after ${ROUND_SECONDS / 60} minutes.`;
    byId('play-again').hidden = r.waitForHost;
    byId('result-wait').hidden = !r.waitForHost;
    this.show('result');
  }

  hide(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    this.current = null;
    byId('menu').hidden = true;
    document.body.classList.remove('in-menu');
  }

  /** Move the highlight by one control (dir = -1 or 1), wrapping around. */
  moveFocus(dir: number): void {
    const all = this.controls();
    if (all.length === 0) return;
    const i = all.indexOf(document.activeElement as HTMLElement);
    all[i < 0 ? 0 : (i + dir + all.length) % all.length].focus();
  }

  /** Press the highlighted button (the first one if nothing is highlighted). */
  confirm(): void {
    const all = this.controls();
    const at = all.find((b) => b === document.activeElement) ?? all[0];
    if (at instanceof HTMLButtonElement) at.click();
  }

  private controls(): HTMLElement[] {
    if (!this.current) return [];
    return [...byId(`menu-${this.current}`).querySelectorAll<HTMLElement>('button:not([hidden]), input')];
  }
}
