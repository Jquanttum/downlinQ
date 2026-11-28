import { useCallback, useEffect, useState } from 'react';
import { Copy, RotateCw, Trash2 } from 'lucide-react';
import { clearRecords, listRecords, removeRecord, type HistoryRecord } from '../storage/history';
import { LABEL, type UiState } from '../utils/status';

export default function History({ enabled, onRetry }: { enabled: boolean; onRetry: (original: string) => void }) {
  const [rows, setRows] = useState<HistoryRecord[]>([]); const [q, setQ] = useState(''); const [confirm, setConfirm] = useState(false);
  const load = useCallback(() => listRecords().then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  const shown = rows.filter(r => `${r.title} ${r.original} ${r.resolved ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (<>
    <h2>History</h2>
    {!enabled && <p className="note">History is turned off. New links are not being saved (change this in Settings).</p>}
    <label htmlFor="hq" className="sr">Search history</label>
    <input id="hq" type="search" placeholder="Search history" value={q} onChange={e => setQ(e.target.value)} />
    {rows.length > 0 && (confirm
      ? <button className="btn danger" onClick={async () => { await clearRecords(); setConfirm(false); load(); }}>Confirm: delete all {rows.length}</button>
      : <button className="btn" onClick={() => setConfirm(true)}><Trash2 size={18} /> Clear all</button>)}
    {rows.length === 0 && <p className="sub">Nothing here yet. Resolved links appear here, stored only on this device.</p>}
    <section className="results">
      {shown.map(r => (
        <article key={r.id} className="card" aria-label={r.title}>
          <header><h3>{r.title}</h3><span className="badge">{LABEL[r.verification as UiState] ?? r.verification}</span></header>
          <dl><dt>Date</dt><dd>{new Date(r.date).toLocaleString()}</dd><dt>Original</dt><dd className="url">{r.original}</dd>
            {r.resolved && <><dt>Resolved</dt><dd className="url">{r.resolved}</dd></>}
            <dt>Download</dt><dd>{r.download === 'requested' ? 'Requested' : 'Not requested'}</dd></dl>
          <footer>
            <button className="btn" onClick={() => onRetry(r.original)}><RotateCw size={18} /> Retry</button>
            <button className="btn" onClick={() => navigator.clipboard?.writeText(r.resolved ?? r.original).catch(() => {})}><Copy size={18} /> Copy link</button>
            <button className="btn" onClick={async () => { await removeRecord(r.id); load(); }}><Trash2 size={18} /> Remove</button>
          </footer>
        </article>
      ))}
    </section>
  </>);
}
