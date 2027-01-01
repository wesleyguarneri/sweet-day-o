import type { Sounds } from '../audio/Sounds.ts';
import { type Settings, saveSettings } from '../game/settings.ts';
import { byId } from './dom.ts';

/** The corner button (and M key) that switches the sound off and on. The choice is remembered. */
export function setUpSoundButton(settings: Settings, sounds: Sounds): void {
  const button = byId<HTMLButtonElement>('sound');
  const show = () => {
    byId('sound-on').hidden = settings.muted;
    byId('sound-off').hidden = !settings.muted;
    button.setAttribute('aria-pressed', String(settings.muted));
  };
  const toggle = () => {
    settings.muted = !settings.muted;
    sounds.setMuted(settings.muted);
    saveSettings(settings);
    show();
  };
  // Keep the keyboard focus where it was: Space and Enter belong to the foxes and menus.
  button.addEventListener('pointerdown', (e) => e.preventDefault());
  button.addEventListener('mousedown', (e) => e.preventDefault());
  button.onclick = toggle;
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
    toggle();
  });
  show();
}
