// Every full-screen menu: title, settings, "how many foxes?" and the result
// screen (markup in index.html). Works with the mouse, and with any control
// set: move to choose, shake to confirm.

import { type Outcome, ROUND_SECONDS } from '../game/Round.ts';
import type { Settings } from '../game/settings.ts';
import { byId } from './dom.ts';

export type MenuScreen = 'title' | 'settings' | 'foxes' | 'result';
const SCREENS: readonly MenuScreen[] = ['title', 'settings', 'foxes', 'result'];

export interface MenuActions {
  /** Start a new game with this many foxes. */
  start(foxes: number): void;
  playAgain(): void;
  toTitle(): void;
  settingsChanged(settings: Settings): void;
}

export interface RoundResult {
  outcome: Outcome;
  fruit: number;
  goal: number;
  foxes: number;
  guards: boolean;
}

export class Menus {
  private current: MenuScreen | null = null;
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
    this.buttons()[0]?.focus();
  }

  showResult(r: RoundResult): void {
    const won = r.outcome === 'foxes';
    byId('result-title').textContent = won ? 'Congratulations!' : r.guards ? 'The guards win!' : "Time's up!";
    const who = r.foxes > 1 ? `Together, your ${r.foxes} foxes` : 'You';
    byId('result-message').textContent = won
      ? `${who} gathered ${r.fruit} fruit!`
      : `${who} had ${r.fruit} of ${r.goal} fruit after ${ROUND_SECONDS / 60} minutes.`;
    this.show('result');
  }

  hide(): void {
    (document.activeElement as HTMLElement | null)?.blur();
    this.current = null;
    byId('menu').hidden = true;
    document.body.classList.remove('in-menu');
  }

  /** Move the highlight by one button (dir = -1 or 1), wrapping around. */
  moveFocus(dir: number): void {
    const buttons = this.buttons();
    if (buttons.length === 0) return;
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[i < 0 ? 0 : (i + dir + buttons.length) % buttons.length].focus();
  }

  /** Press the highlighted button (the first one if nothing is highlighted). */
  confirm(): void {
    const buttons = this.buttons();
    (buttons.find((b) => b === document.activeElement) ?? buttons[0])?.click();
  }

  private buttons(): HTMLButtonElement[] {
    return this.current ? [...byId(`menu-${this.current}`).querySelectorAll('button')] : [];
  }
}
