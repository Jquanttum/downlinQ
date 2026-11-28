import { ClipboardPaste, Search, Trash2 } from 'lucide-react';
import ResultCard from '../components/ResultCard';
import type { useResolver } from '../hooks/useResolver';

export default function Home({ r }: { r: ReturnType<typeof useResolver> }) {
  const paste = () => navigator.clipboard?.readText().then(r.setText).catch(() => {});
  return (<>
    <p className="sub">Paste a wrapped, encoded or redirecting document link. DownlinQ finds the real address, verifies it, and only then offers a download.</p>
    <section className="input">
      <label htmlFor="urls" className="sr">Document link{r.batch ? 's' : ''}</label>
      <textarea id="urls" rows={r.batch ? 6 : 3} value={r.text} onChange={e => r.setText(e.target.value)} spellCheck={false} autoCapitalize="off" autoCorrect="off"
        placeholder={r.batch ? 'One link per line' : 'Paste a link, e.g. moz-extension://…/enhanced-reader.html?pdf=…'} />
      <div className="row">
        <button className="btn primary grow" onClick={r.resolveText} disabled={r.busy || !r.text.trim()}><Search size={18} /> {r.busy ? 'Resolving…' : 'Resolve'}</button>
        <button className="btn" onClick={paste}><ClipboardPaste size={18} /> Paste</button>
        <button className="btn" onClick={r.clear}><Trash2 size={18} /> Clear</button>
        <label className="toggle"><input type="checkbox" checked={r.batch} onChange={e => r.setBatch(e.target.checked)} /> Batch mode</label>
      </div>
    </section>
    <section aria-live="polite" className="results">
      {r.items.map(i => <ResultCard key={i.id} item={i} onRetry={r.check} onDownload={r.markDownload} />)}
    </section>
  </>);
}
