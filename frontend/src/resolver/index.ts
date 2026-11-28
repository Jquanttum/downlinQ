/** Pure, offline URL resolver. No network access; extension URLs are treated as strings only. */
export type WrapperType = 'direct' | 'moz-extension' | 'chrome-extension' | 'viewer';
export interface Candidate { url: string; param: string; score: number; reason: string }
export interface Resolution {
  original: string; resolved: string | null; wrapper: WrapperType | null; param: string | null;
  candidates: Candidate[]; format: string | null; confidence: number; explanation: string;
  /** Extraction never verifies anything; verification is a separate (online) step. */
  verification: 'unverified'; error?: string;
}
export interface Rules { params: string[]; maxDepth: number }
export const DEFAULT_RULES: Rules = {
  params: ['pdf', 'file', 'document', 'download', 'url', 'source', 'src', 'attachment',
    'documenturl', 'fileurl', 'media', 'content'],
  maxDepth: 3,
};
const DOC_EXT = /\.(pdf|docx?|xlsx?|pptx?|txt|epub)(?=$|[?#])/i;
const HTTP = /^https?:\/\//i;

function decodeNested(v: string): string {
  let s = v.trim();
  for (let i = 0; i < 5 && /^https?(%3A|:%2F)/i.test(s); i++) {
    try { s = decodeURIComponent(s); } catch { break; }
  }
  return s;
}
export function detectFormat(url: string): string | null {
  const m = DOC_EXT.exec(new URL(url).pathname + new URL(url).search);
  if (m) return m[1].toLowerCase();
  return /pdfdirect|\/pdf\//i.test(url) ? 'pdf' : null;
}
function embedded(u: URL, rules: Rules): Candidate[] {
  const out = new Map<string, Candidate>();
  const sources = [u.searchParams, new URLSearchParams(u.hash.replace(/^#/, ''))];
  for (const p of sources) for (const [k, raw] of p.entries()) {
    if (!rules.params.includes(k.toLowerCase())) continue;
    const val = decodeNested(raw);
    if (!HTTP.test(val)) continue;
    try { new URL(val); } catch { continue; }
    let score = 50 + (k.toLowerCase() === 'pdf' ? 30 : 0) + (detectFormat(val) ? 20 : 0) + (val.startsWith('https:') ? 10 : 0);
    const c = { url: val, param: k, score, reason: `value of "${k}" parameter${detectFormat(val) ? ', looks like a document' : ''}` };
    const prev = out.get(val);
    if (!prev || prev.score < score) out.set(val, c);
  }
  return [...out.values()].sort((a, b) => b.score - a.score);
}
const fail = (original: string, error: string): Resolution => ({
  original, resolved: null, wrapper: null, param: null, candidates: [], format: null,
  confidence: 0, explanation: error, verification: 'unverified', error,
});

export function resolve(input: string, rules: Rules = DEFAULT_RULES, depth = 0): Resolution {
  const original = input.trim();
  let u: URL;
  try { u = new URL(original); } catch { return fail(original, 'Malformed URL'); }
  const proto = u.protocol;
  if (!['http:', 'https:', 'moz-extension:', 'chrome-extension:'].includes(proto))
    return fail(original, `Unsupported scheme: ${proto}`);
  const isExt = proto.endsWith('extension:');
  const candidates = embedded(u, rules);
  if (candidates.length) {
    const top = candidates[0];
    let resolved = top.url, wrapper: WrapperType = isExt ? (proto === 'moz-extension:' ? 'moz-extension' : 'chrome-extension') : 'viewer';
    if (depth < rules.maxDepth) {
      const inner = resolve(top.url, rules, depth + 1);
      if (inner.wrapper !== 'direct' && inner.resolved) resolved = inner.resolved;
    }
    const format = detectFormat(resolved);
    return { original, resolved, wrapper, param: top.param, candidates, format,
      confidence: Math.min(1, top.score / 100), verification: 'unverified',
      explanation: `Extracted from ${wrapper} URL: ${top.reason}. Not yet verified.` };
  }
  if (isExt) return fail(original, 'Extension URL contains no embedded http(s) destination');
  const format = detectFormat(original);
  return { original, resolved: original, wrapper: 'direct', param: null, candidates: [],
    format, confidence: format ? 0.9 : 0.4, verification: 'unverified',
    explanation: format ? 'Direct URL that looks like a document. Not yet verified.' : 'Direct URL with no recognised document pattern. Not yet verified.' };
}
export function resolveMany(text: string, rules = DEFAULT_RULES): Resolution[] {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => resolve(l, rules));
}
