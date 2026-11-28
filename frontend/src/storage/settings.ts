export type Theme = 'system' | 'light' | 'dark';
export interface Settings { theme: Theme; history: boolean }
const KEY = 'downlinq:settings', DEFAULT: Settings = { theme: 'system', history: true };
export function loadSettings(): Settings {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return DEFAULT; }
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }
