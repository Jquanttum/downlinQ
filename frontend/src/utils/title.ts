export function docTitle(target: string | null, filename?: string | null): string {
  if (filename) return filename;
  if (!target) return 'Unresolved link';
  try { const u = new URL(target); return decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() ?? u.hostname); } catch { return target; }
}
