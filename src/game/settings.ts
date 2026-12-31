// Player preferences, remembered between visits.

export interface Settings {
  guards: boolean;
}

const KEY = 'sweet-day-o.settings';

export function loadSettings(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return { guards: saved.guards !== false };
  } catch {
    return { guards: true }; // storage blocked or unreadable
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage is blocked: the choice still applies until the page closes.
  }
}
