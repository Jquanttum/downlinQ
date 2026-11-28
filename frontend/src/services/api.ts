export interface VerifyResult {
  status: string; verified: boolean; final_url: string | null; http_status: number | null;
  content_type: string | null; size: number | null; filename: string | null; format: string | null; detail: string;
}
const base: string = import.meta.env.VITE_API_BASE ?? '';
export async function verifyUrl(url: string, signal?: AbortSignal): Promise<VerifyResult> {
  const r = await fetch(`${base}/api/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }), signal });
  if (!r.ok) throw new Error(r.status === 429 ? 'Rate limited' : `Backend error ${r.status}`);
  return r.json();
}
export const downloadHref = (url: string) => `${base}/api/download?url=${encodeURIComponent(url)}`;
