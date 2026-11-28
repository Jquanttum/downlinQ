import { useRef, useState } from 'react';
import { resolve } from '../resolver';
import { verifyUrl, type VerifyResult } from '../services/api';
import { fromVerify, type UiState } from '../utils/status';
import { docTitle } from '../utils/title';
import { runPool } from '../utils/pool';
import { markDownloadRequested, saveRecord } from '../storage/history';
import type { Item } from '../components/ResultCard';

let seq = 0;
const SESSION = Date.now(), CONCURRENCY = 3;
export function useResolver(historyOn: boolean) {
  const [text, setText] = useState(''); const [batch, setBatch] = useState(false);
  const [items, setItems] = useState<Item[]>([]); const [busy, setBusy] = useState(false);
  const on = useRef(historyOn); on.current = historyOn;
  const patch = (id: number, p: Partial<Item>) => setItems(xs => xs.map(x => (x.id === id ? { ...x, ...p } : x)));
  const save = (it: Item, state: UiState, v?: VerifyResult) => {
    if (!on.current) return;
    const target = v?.final_url ?? it.resolution.resolved;
    saveRecord({ id: `${SESSION}-${it.id}`, original: it.input, resolved: target, title: docTitle(target, v?.filename), type: v?.format ?? it.resolution.format, date: new Date().toISOString(), verification: state, download: 'none' }).catch(() => {});
  };
  async function check(it: Item) {
    patch(it.id, { state: 'processing', note: undefined });
    if (!navigator.onLine) { patch(it.id, { state: 'extracted', note: 'You are offline, so verification was skipped. Retry when you are back online.' }); save(it, 'extracted'); return; }
    try { const v = await verifyUrl(it.resolution.resolved!); const state = fromVerify(v); patch(it.id, { verify: v, state }); save(it, state, v); }
    catch { patch(it.id, { state: 'extracted', note: 'The verification service could not be reached, so this link is extracted but not verified.' }); save(it, 'extracted'); }
  }
  async function run(inputs: string[]) {
    if (!inputs.length) return;
    const fresh: Item[] = inputs.map(input => { const r = resolve(input); return { id: ++seq, input, resolution: r, state: r.error ? 'failed' : 'queued' }; });
    setItems(xs => [...fresh, ...xs]); setBusy(true);
    fresh.filter(i => i.resolution.error).forEach(i => save(i, 'failed'));
    await runPool(fresh.filter(i => !i.resolution.error), CONCURRENCY, check);
    setBusy(false);
  }
  const lines = () => text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  return {
    text, setText, batch, setBatch, items, busy, check,
    resolveText: () => run(batch ? lines() : lines().slice(0, 1)),
    start: (original: string) => { setText(original); setBatch(false); return run([original]); },
    clear: () => { setText(''); setItems([]); },
    markDownload: (it: Item) => { if (on.current) markDownloadRequested(`${SESSION}-${it.id}`).catch(() => {}); },
  };
}
