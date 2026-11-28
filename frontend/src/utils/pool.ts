/** Runs worker over items with at most `limit` in flight. One failing item never stops the rest. */
export async function runPool<T>(items: T[], limit: number, worker: (item: T) => Promise<void>) {
  let i = 0;
  const run = async () => { while (i < items.length) { const item = items[i++]; try { await worker(item); } catch { /* isolated */ } } };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
}
