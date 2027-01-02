// Every full-screen menu: title, settings, "how many foxes?", online
// rooms and the result screen (markup in index.html). Works with the mouse, and with any control
// set: move to choose, shake to confirm.

import { type Outcome, ROUND_SECONDS } from '../game/Round.ts';
import type { Settings } from '../game/settings.ts';
import { DIFFICULTIES, type Difficulty } from '../guards/guardTuning.ts';
import { isTouchDevice } from '../input/touchDevice.ts';
import { inviteLink } from '../online/inviteLink.ts';
import { CODE_LENGTH, MAX_MEMBERS } from '../online/relayProtocol.ts';
import { PLAYER_COLORS } from '../players/playerColors.ts';
import { byId } from './dom.ts';
import { shareLink } from './shareLink.ts';

export type MenuScreen = 'title' | 'settings' | 'foxes' | 'mine' | 'online' | 'lobby' | 'pause' | 'result';
const SCREENS: readonly MenuScreen[] = ['title', 'settings', 'foxes', 'mine', 'online', 'lobby', 'pause', 'result'];

export interface MenuActions {
  /** Start a new game with this many foxes; `mine` (from 0) gets the on-screen stick on a phone. */
  start(foxes: number, mine: number): void;
  playAgain(): void;
  toTitle(): void;
  /** Close the in-game menu. */
  resume(): void;
  settingsChanged(settings: Settings): void;
  createRoom(): void;
  joinRoom(code: string): void;
  /** Change to a free player number. */
  pickFox(slot: number): void;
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
  host: number;
  /** The host's choice; null until a guest has heard it. */
  difficulty: Difficulty | null;
}

export class Menus {
  private current: MenuScreen | null = null;
  private readonly actions: MenuActions;
  private readonly codeInput = byId<HTMLInputElement>('room-code');
  private readonly guardsToggle = byId<HTMLButtonElement>('guards-toggle');

  constructor(settings: Settings, actions: MenuActions) {
    this.actions = actions;
    const on = (id: string, fn: () => void) => (byId<HTMLButtonElement>(id).onclick = fn);
    on('start-game', () => this.show('foxes'));
    on('open-settings', () => this.show('settings'));
    on('settings-back', () => this.show('title'));
    on('foxes-back', () => this.show('title'));
    on('play-again', () => actions.playAgain());
    on('to-menu', () => actions.toTitle());
    on('resume', () => actions.resume());
    on('pause-to-menu', () => actions.toTitle());
    for (const b of byId('fox-counts').querySelectorAll('button')) {
      b.onclick = () => {
        const foxes = Number(b.value);
        if (foxes > 1 && isTouchDevice()) this.askMine(foxes);
        else actions.start(foxes, 0);
      };
    }
    on('mine-back', () => this.show('foxes'));

    on('play-online', () => this.showOnline(''));
    on('create-room', () => actions.createRoom());
    on('online-back', () => {
      actions.leaveRoom();
      this.show('title');
    });
    on('lobby-start', () => actions.startOnline());
    on('lobby-share', () => void this.share());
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

    // The same choice sits in Settings and in the waiting room.
    const showDifficulty = () => {
      for (const id of ['difficulty-state', 'lobby-difficulty-state']) byId(id).textContent = difficultyName(settings.difficulty);
    };
    for (const id of ['difficulty', 'lobby-difficulty']) {
      on(id, () => {
        settings.difficulty = DIFFICULTIES[(DIFFICULTIES.indexOf(settings.difficulty) + 1) % DIFFICULTIES.length];
        showDifficulty();
        actions.settingsChanged(settings);
      });
    }
    showDifficulty();
  }

  show(screen: MenuScreen): void {
    this.current = screen;
    for (const s of SCREENS) byId(`menu-${s}`).hidden = s !== screen;
    byId('menu').hidden = false;
    // The title screen has its own large logo.
    document.body.classList.toggle('in-menu', screen !== 'result' && screen !== 'pause');
    this.controls()[0]?.focus();
  }

  showing(screen: MenuScreen): boolean {
    return this.current === screen;
  }

  /** Phone shared by several foxes: which one does the stick move? */
  private askMine(foxes: number): void {
    byId('mine-choices').replaceChildren(
      ...Array.from({ length: foxes }, (_, i) => {
        const b = foxButton(i, `P${i + 1}`);
        b.onclick = () => this.actions.start(foxes, i);
        return b;
      }),
    );
    this.show('mine');
  }

  /** Share the link to this room, and say what happened. */
  private async share(): Promise<void> {
    const code = byId('lobby-code').textContent ?? '';
    const link = inviteLink(window.location.href, code);
    const outcome = await shareLink(link, `Join my room in Sweet Day-O! The code is ${code}.`);
    if (outcome === 'shared' || byId('lobby-code').textContent !== code) return;
    const note = byId('lobby-link');
    note.textContent = outcome === 'copied' ? 'Link copied! Send it to your friends.' : `Copy this link: ${link}`;
    note.hidden = false;
  }

  /** The create/join screen, with a message such as why a room ended, and a code to try (again). */
  showOnline(status: string, code = ''): void {
    this.codeInput.value = code;
    this.show('online');
    this.setOnlineStatus(status);
  }

  setOnlineStatus(status: string): void {
    byId('online-status').textContent = status;
  }

  showLobby(view: LobbyView): void {
    const host = view.me === view.host;
    if (this.current !== 'lobby') byId('lobby-link').hidden = true;
    byId('lobby-code').textContent = view.code;
    // The list is rebuilt, so put the highlight back where it was.
    const focused = (document.activeElement as HTMLElement | null)?.dataset.fox;
    const buttons = Array.from({ length: MAX_MEMBERS }, (_, slot) => {
      const taken = view.members.includes(slot);
      const notes = [slot === view.me ? 'you' : '', slot === view.host ? 'host' : '', taken ? '' : 'free'].filter(Boolean).join(', ');
      const b = foxButton(slot, `P${slot + 1}${notes ? ` (${notes})` : ''}`);
      b.disabled = taken;
      b.classList.toggle('mine', slot === view.me);
      b.classList.toggle('free', !taken);
      b.onclick = () => this.actions.pickFox(slot);
      return b;
    });
    byId('lobby-foxes').replaceChildren(
      ...buttons.map((b) => {
        const li = document.createElement('li');
        li.append(b);
        return li;
      }),
    );
    const start = byId('lobby-start');
    start.hidden = !host;
    byId('lobby-difficulty').hidden = !host;
    const chosen = byId('lobby-difficulty-note');
    chosen.hidden = host || view.difficulty === null;
    chosen.textContent = view.difficulty ? `Difficulty: ${difficultyName(view.difficulty)}` : '';
    byId('lobby-hint').textContent = host
      ? 'Share the link or the code, then start when everyone is here.'
      : `Waiting for the host to start…${isTouchDevice() ? '' : ' Any of the controls below will move your fox.'}`;
    const main = host ? start : byId('lobby-leave');
    if (this.current !== 'lobby') {
      this.show('lobby');
      main.focus();
    } else if (focused !== undefined) {
      const again = buttons[Number(focused)];
      (again.disabled ? main : again).focus();
    }
  }

  /** The menu during a round. Online, the game goes on behind it. */
  showPause(online: 'host' | 'guest' | null): void {
    byId('pause-title').textContent = online ? 'Menu' : 'Paused';
    byId('pause-note').textContent = {
      none: 'Going to the main menu ends this round.',
      guest: 'The game goes on while this is open. Going to the main menu leaves the room.',
      host: 'The game goes on while this is open. Going to the main menu closes the room for everyone.',
    }[online ?? 'none'];
    this.show('pause');
  }

  showResult(r: RoundResult): void {
    const won = r.outcome === 'foxes';
    byId('menu-result').classList.toggle('win', won);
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
    return [...byId(`menu-${this.current}`).querySelectorAll<HTMLElement>('button:not([hidden]):not(:disabled), input')];
  }
}

function difficultyName(d: Difficulty): string {
  return d[0].toUpperCase() + d.slice(1);
}

/** A button in a fox's scarf colour. */
function foxButton(index: number, text: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'button fox';
  b.dataset.fox = String(index);
  b.textContent = text;
  b.style.setProperty('--fox', `#${PLAYER_COLORS[index].main.toString(16).padStart(6, '0')}`);
  return b;
}
