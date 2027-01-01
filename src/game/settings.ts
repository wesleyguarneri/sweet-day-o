// Player preferences, remembered between visits.

import { DIFFICULTIES, type Difficulty } from '../guards/guardTuning.ts';

export interface Settings {
  guards: boolean;
  muted: boolean;
  difficulty: Difficulty;
}

const KEY = 'sweet-day-o.settings';

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const difficulty = DIFFICULTIES.find((d) => d === saved.difficulty) ?? 'normal';
    return { guards: saved.guards !== false, muted: saved.muted === true, difficulty };
  } catch {
    return { guards: true, muted: false, difficulty: 'normal' }; // storage blocked or unreadable
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage is blocked: the choice still applies until the page closes.
  }
}
