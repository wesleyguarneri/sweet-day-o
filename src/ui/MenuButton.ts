import { byId } from './dom.ts';

/** The corner button (and Esc key) for the menu during a round. `toggle` opens or closes it. */
export function setUpMenuButton(open: () => void, toggle: () => void): void {
  const button = byId<HTMLButtonElement>('menu-button');
  // Keep the keyboard focus where it was: Space and Enter belong to the foxes and menus.
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  button.addEventListener('mousedown', (e) => e.preventDefault());
  button.onclick = open;
  // With another finger on the stick, phones send no click.
  button.addEventListener('pointerup', (e) => {
    if (!e.isPrimary) open();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && !e.repeat) toggle();
  });
}
