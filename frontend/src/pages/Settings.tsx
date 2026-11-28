import { Download } from 'lucide-react';
import type { Settings, Theme } from '../storage/settings';
import { clearRecords } from '../storage/history';

export default function SettingsPage({ s, update, canInstall, install }: { s: Settings; update: (p: Partial<Settings>) => void; canInstall: boolean; install: () => void }) {
  return (<>
    <h2>Settings</h2>
    <div className="panel">
      <label className="field">Theme
        <select value={s.theme} onChange={e => update({ theme: e.target.value as Theme })}>
          <option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option>
        </select>
      </label>
      <label className="toggle"><input type="checkbox" checked={s.history} onChange={e => update({ history: e.target.checked })} /> Save history on this device</label>
      <button className="btn" onClick={() => clearRecords()}>Delete saved history</button>
    </div>
    <h2>Install</h2>
    <div className="panel">
      {canInstall ? <button className="btn primary" onClick={install}><Download size={18} /> Install DownlinQ</button> : <p className="sub">Install prompt not available right now.</p>}
      <p className="sub">Android and desktop Chrome/Edge: use the install button or the browser menu. iPhone and iPad: tap Share, then Add to Home Screen.</p>
    </div>
    <p className="sub">Preferences are stored only in this browser.</p>
  </>);
}
