export interface HistoryRecord {
  id: string; original: string; resolved: string | null; title: string; type: string | null;
  date: string; verification: string; download: 'none' | 'requested';  // 'requested' = Download clicked; completion can't be observed
}
const DB = 'downlinq', STORE = 'history';
const open = () => new Promise<IDBDatabase>((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode); const rq = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); res(rq.result); };
    t.onerror = t.onabort = () => { db.close(); rej(t.error); };
  });
}
export const saveRecord = (r: HistoryRecord) => tx('readwrite', s => s.put(r));
export const removeRecord = (id: string) => tx('readwrite', s => s.delete(id));
export const clearRecords = () => tx('readwrite', s => s.clear());
export const listRecords = async () => (await tx<HistoryRecord[]>('readonly', s => s.getAll())).sort((a, b) => b.date.localeCompare(a.date));
export async function markDownloadRequested(id: string) {
  const r = await tx<HistoryRecord | undefined>('readonly', s => s.get(id));
  if (r) await saveRecord({ ...r, download: 'requested' });
}
