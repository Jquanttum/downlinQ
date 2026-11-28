# DownlinQ

*Complex links. Simple downloads.*

Paste → Resolve → Verify → Download. DownlinQ unwraps complicated document URLs (browser reader-extension wrappers, encoded and nested links, viewer URLs) to the real document address, verifies it, and helps you download it. It never bypasses authentication or publisher access controls.

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Offline URL resolver engine + tests | Done |
| 2 | Django backend: SSRF-safe verification and streaming | Done |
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

## Phase 2: backend (`backend/`)

Django REST Framework API. Modules: `security/` (SSRF guard), `verification/` (HEAD → Range GET → signature sniffing), `downloads/` (size-capped streaming), `api/` (views).

- `GET /api/health`, `POST /api/verify {"url": ...}`, `GET /api/download?url=...` (refuses anything not verified; never stores documents).
- SSRF: http/https and ports 80/443/8080/8443 only; no URL credentials; loopback, private, link-local, reserved, CGNAT and cloud-metadata destinations blocked; every redirect hop revalidated (max 5, loop detection); DNS rebinding defended at socket level (resolve, validate, connect to the validated IP); connect/read timeouts; 200 MB cap; per-IP rate limit (`DOWNLINQ_RATE`, default 30/min); query strings never logged.
- Verification statuses: `verified`, `unsupported` (e.g. HTML served from a .pdf URL), `auth_required`, `restricted`, `not_found`, `expired`, `rate_limited`, `server_error`, `timeout`, `dns_failure`, `blocked`, `redirect_error`, `network_error`, `failed`.

```bash
cd backend
python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python -m pytest                                    # 51 passed
DJANGO_DEBUG=1 python manage.py runserver           # http://127.0.0.1:8000/api/health
```

Environment variables: `DJANGO_SECRET_KEY` (required in production), `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `DJANGO_HTTPS`, `DOWNLINQ_RATE`, `LOG_LEVEL`.

## Known limitations

- Paywalled links (e.g. Wiley `pdfdirect`) resolve correctly but are expected to verify as authentication-required. Planned fallback: "Open in new tab", so your own browser session does the fetch.
- Backend tests use faked network responses; no live publisher traffic is tested. No frontend yet.
- The rate limiter uses Django's in-process cache, so limits are per worker; use a shared cache (Redis) for multi-worker production.
