import { describe, it, expect } from 'vitest';
import { clearRecords, listRecords, markDownloadRequested, removeRecord, saveRecord, type HistoryRecord } from '../src/storage/history';
const rec = (id: string, date: string): HistoryRecord => ({ id, original: 'o' + id, resolved: 'https://a.example/' + id, title: id + '.pdf', type: 'pdf', date, verification: 'download_available', download: 'none' });
describe('IndexedDB history (36)', () => {
  it('persists, sorts newest first, removes and clears', async () => {
    await saveRecord(rec('a', '2026-01-01')); await saveRecord(rec('b', '2026-02-01'));
    expect((await listRecords()).map(r => r.id)).toEqual(['b', 'a']);
    await removeRecord('b'); expect((await listRecords()).map(r => r.id)).toEqual(['a']);
    await clearRecords(); expect(await listRecords()).toEqual([]);
  });
  it('upserts by id (retries do not duplicate) and marks download requests', async () => {
    await saveRecord(rec('a', '2026-01-01')); await saveRecord({ ...rec('a', '2026-01-02'), verification: 'failed' });
    expect(await listRecords()).toHaveLength(1);
    await markDownloadRequested('a'); expect((await listRecords())[0].download).toBe('requested');
    await markDownloadRequested('missing');
  });
});
