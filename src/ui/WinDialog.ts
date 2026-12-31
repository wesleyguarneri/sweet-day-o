// The "you did it!" prompt shown when the team reaches its fruit goal. Plain
// DOM on top of the canvas (markup in index.html), so it is easy to read,
// clickable and announced by screen readers.

import { byId } from './dom.ts';

export class WinDialog {
  private readonly root = byId('win');
  private readonly message = byId('win-message');
  private readonly button = byId<HTMLButtonElement>('play-again');

  constructor(onPlayAgain: () => void) {
    this.button.onclick = onPlayAgain;
  }

  show(fruit: number, playerCount: number): void {
    this.message.textContent =
      playerCount > 1 ? `Together, your ${playerCount} foxes gathered ${fruit} fruit!` : `You gathered ${fruit} fruit!`;
    this.root.hidden = false;
    this.button.focus();
  }

  hide(): void {
    this.button.blur();
    this.root.hidden = true;
  }
}
