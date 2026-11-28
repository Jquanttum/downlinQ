import { Download } from 'lucide-react';
import { useRoute, go } from './hooks/useRoute';
import { useSettings } from './hooks/useSettings';
import { usePwa } from './hooks/usePwa';
import { useResolver } from './hooks/useResolver';
import Nav from './components/Nav';
import Home from './pages/Home';
import History from './pages/History';
import SettingsPage from './pages/Settings';
import { About, Privacy } from './pages/Static';

function Logo() {
  return (<svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="var(--accent)" />
    <path d="M12 8h11l6 6v18H12z" fill="#fff" opacity=".95" /><path d="M16 24a4 4 0 0 1 4-4h2m-6 8h2a4 4 0 0 0 4-4" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" fill="none" /></svg>);
}

export default function App() {
  const route = useRoute();
  const [settings, update] = useSettings();
  const pwa = usePwa();
  const r = useResolver(settings.history);
  return (
    <div className="app">
      <header className="hero">
        <Logo /><div><h1>DownlinQ</h1><p className="tag">Complex links. Simple downloads.</p></div>
        {pwa.canInstall && <button className="btn primary install" onClick={pwa.install}><Download size={18} /> Install</button>}
      </header>
      <Nav route={route} />
      {!pwa.online && <div role="status" className="banner">You are offline. Link extraction and history still work; verifying and downloading need a connection.</div>}
      {pwa.updateReady && <div role="status" className="banner">A new version is ready. <button className="btn" onClick={pwa.applyUpdate}>Reload</button></div>}
      <main>
        {route === 'home' && <Home r={r} />}
        {route === 'history' && <History enabled={settings.history} onRetry={o => { go('home'); r.start(o); }} />}
        {route === 'settings' && <SettingsPage s={settings} update={update} canInstall={pwa.canInstall} install={pwa.install} />}
        {route === 'about' && <About />}
        {route === 'privacy' && <Privacy />}
      </main>
    </div>
  );
}
