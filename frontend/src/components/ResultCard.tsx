import { useState } from 'react';
import { Copy, Download, ExternalLink, RotateCw } from 'lucide-react';
import type { Resolution } from '../resolver';
import type { VerifyResult } from '../services/api';
import { downloadHref } from '../services/api';
import { LABEL, formatSize, type UiState } from '../utils/status';
import { docTitle } from '../utils/title';

export interface Item { id: number; input: string; resolution: Resolution; state: UiState; verify?: VerifyResult; note?: string }

export default function ResultCard({ item, onRetry, onDownload }: { item: Item; onRetry: (i: Item) => void; onDownload: (i: Item) => void }) {
  const [copied, setCopied] = useState(false);
  const { resolution: r, verify: v, state } = item;
  const target = v?.final_url ?? r.resolved;
  const title = docTitle(target, v?.filename);
  const fmt = (v?.format ?? r.format)?.toUpperCase();
  const size = formatSize(v?.size ?? null);
  const copy = async () => { await navigator.clipboard?.writeText(target!).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <article className={`card s-${state}`} aria-label={title}>
      <header><h3>{title}</h3><span className={`badge b-${state}`}>{LABEL[state]}</span></header>
      <dl>
        {fmt && <><dt>Type</dt><dd>{fmt}{size && ` · ${size}`}</dd></>}
        <dt>Original</dt><dd className="url">{item.input}</dd>
        {target && <><dt>Destination</dt><dd className="url">{target}</dd></>}
      </dl>
      <p className="why">{r.error ?? v?.detail ?? r.explanation}</p>
      {item.note && <p className="note">{item.note}</p>}
      <footer>
        {state === 'download_available' && <a className="btn primary" href={downloadHref(r.resolved!)} onClick={() => onDownload(item)}><Download size={18} /> Download</a>}
        {target && <a className="btn" href={target} target="_blank" rel="noopener noreferrer"><ExternalLink size={18} /> Open</a>}
        {target && <button className="btn" onClick={copy}><Copy size={18} /> {copied ? 'Copied' : 'Copy link'}</button>}
        {r.resolved && (state === 'extracted' || state === 'failed') && <button className="btn" onClick={() => onRetry(item)}><RotateCw size={18} /> Retry</button>}
      </footer>
    </article>
  );
}
