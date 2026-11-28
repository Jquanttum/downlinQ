import { useEffect, useState } from 'react';
import { registerSW } from '../pwa';
interface InstallEvent extends Event { prompt: () => Promise<void> }
export function usePwa() {
  const [deferred, setDeferred] = useState<InstallEvent | null>(null);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const bip = (e: Event) => { e.preventDefault(); setDeferred(e as InstallEvent); };
    const on = () => setOnline(true), off = () => setOnline(false), done = () => setDeferred(null);
    window.addEventListener('beforeinstallprompt', bip); window.addEventListener('online', on);
    window.addEventListener('offline', off); window.addEventListener('appinstalled', done);
    if (import.meta.env.PROD) registerSW(setWaiting);
    return () => { window.removeEventListener('beforeinstallprompt', bip); window.removeEventListener('online', on); window.removeEventListener('offline', off); window.removeEventListener('appinstalled', done); };
  }, []);
  return {
    online, canInstall: !!deferred, updateReady: !!waiting,
    install: async () => { if (deferred) { await deferred.prompt(); setDeferred(null); } },
    applyUpdate: () => waiting?.postMessage({ type: 'SKIP_WAITING' }),
  };
}
