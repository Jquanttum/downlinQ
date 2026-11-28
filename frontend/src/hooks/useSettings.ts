import { useEffect, useState } from 'react';
import { loadSettings, saveSettings, type Settings } from '../storage/settings';
export function useSettings() {
  const [s, setS] = useState<Settings>(loadSettings);
  useEffect(() => { s.theme === 'system' ? document.documentElement.removeAttribute('data-theme') : (document.documentElement.dataset.theme = s.theme); }, [s.theme]);
  const update = (p: Partial<Settings>) => setS(prev => { const n = { ...prev, ...p }; saveSettings(n); return n; });
  return [s, update] as const;
}
