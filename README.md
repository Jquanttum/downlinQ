# DownlinQ

*Complex links. Simple downloads.*

Paste → Resolve → Verify → Download. DownlinQ unwraps complicated document URLs (browser reader-extension wrappers, encoded and nested links, viewer URLs) to the real document address, verifies it, and helps you download it. It never bypasses authentication or publisher access controls.

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Offline URL resolver engine + tests | Done |
| 2 | Django backend: SSRF-safe verification and streaming | Not started |
| 3 | React/Vite PWA frontend, batch, IndexedDB history | Not started |
| 4 | Playwright e2e, docs, deployment config | Not started |

## Phase 1: resolver (`frontend/src/resolver`)

Pure TypeScript, no network access. Extension URLs (`moz-extension://`, `chrome-extension://`) are treated strictly as strings.

- Extracts embedded http(s) destinations from configurable parameter names (`pdf`, `file`, `url`, `src`, ...), in the query string and hash.
- Decodes nested percent-encoding without re-encoding, so signed URLs stay intact.
- Deduplicates and ranks candidates, and explains the choice.
- Results are always `verification: 'unverified'`. Verification is a separate online step (Phase 2).
- Rejects malformed URLs and unsupported schemes (`javascript:`, `file:`, `ftp:`, `data:`).

```bash
cd frontend && npm install && npm test
```

Current result: 12/12 tests passing, `tsc --noEmit` clean.

## Known limitations

- Paywalled links (e.g. Wiley `pdfdirect`) resolve correctly but are expected to verify as authentication-required. Planned fallback: "Open in new tab", so your own browser session does the fetch.
- Nothing beyond the resolver exists yet.
