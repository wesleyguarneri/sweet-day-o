// Title menu shown when the site loads (markup in index.html). The world pans
// behind it; the corner logo is hidden while the menu shows the large one.

import { byId } from './dom.ts';

export class StartMenu {
  private readonly root = byId('menu');
  private readonly button = byId<HTMLButtonElement>('start-game');

  constructor(onStart: () => void) {
    this.button.onclick = onStart;
  }

  show(): void {
    document.body.classList.add('in-menu');
    this.root.hidden = false;
    this.button.focus();
  }

  hide(): void {
    this.button.blur();
    this.root.hidden = true;
    document.body.classList.remove('in-menu');
  }
}
