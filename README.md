# DownlinQ

*Complex links. Simple downloads.*

Paste → Resolve → Verify → Download. DownlinQ unwraps complicated document URLs (browser reader-extension wrappers, encoded and nested links, viewer URLs) to the real document address, verifies it, and helps you download it. It never bypasses authentication or publisher access controls.

## Status

| Phase | Scope | State |
|---|---|---|
| 1 | Offline URL resolver engine + tests | Done |
| 2 | Django backend: SSRF-safe verification and streaming | Done |
| 3a | React/Vite frontend: home, result cards, batch mode, API client | Done |
| 3b | IndexedDB history, settings + theme, About/Privacy, PWA, phone layout | Done (e2e browser tests written, not yet run) |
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

## Phase 3a: frontend (`frontend/`)

React 18 + TypeScript + Vite. The resolver runs fully in the browser; the backend is only needed to verify and download.

- Paste / Resolve / Clear, single and batch mode (one link per line, 3 verifications in flight at once, one failure never stops the rest).
- Result cards show title, type, size, original and destination URLs, the explanation, status, and Download / Open / Copy / Retry.
- **Download appears only after backend verification.** If the backend is unreachable the card says "Extracted (not verified)" and offers Open, Copy and Retry.
- Light/dark follows the OS; touch targets are at least 44px.

```bash
cd frontend && npm install
npm test                       # 20 passed (12 resolver + 8 UI)
npm run dev                    # http://localhost:5173, proxies /api to 127.0.0.1:8000
npm run build                  # production bundle in dist/ (set VITE_API_BASE if the API is on another origin)
```

Run the backend in a second terminal (`DJANGO_DEBUG=1 python manage.py runserver`) for full end-to-end use.

## Phase 3b: history, settings, PWA, phone layout

- **Pages** (hash routes `#home #history #settings #about #privacy`): history with search, retry, copy, remove, two-step clear-all; settings with theme (device/light/dark) and a switch to stop saving history; About; Privacy.
- **Storage:** history in IndexedDB (`downlinq`), preferences in localStorage. Downloaded documents are never stored. "Download: Requested" means the button was pressed; browsers don't let a page confirm a finished download.
- **PWA:** web manifest + icons (any and maskable), service worker (`public/sw.js`) precaching the app shell and its hashed assets, never caching `/api/`. Install button when the browser offers it (iOS: Share → Add to Home Screen). A banner appears when a new version is ready; Reload activates it. An offline banner appears when the connection drops and verification is skipped rather than faked.
- **Phones:** bottom tab bar with safe-area padding, 16px inputs (no iOS zoom), 44px+ touch targets, stacked buttons and single-column details on narrow screens.

```bash
cd frontend && npm test      # 30 passed
npm run build && npm run preview   # PWA features need the built app (service worker is production-only)
npx playwright install chromium && npm run e2e   # browser tests, see below
```

`e2e/app.spec.ts` (Playwright, desktop + Pixel 7) checks no sideways scrolling, manifest + service worker + offline shell, and the fixed bottom tab bar. **These were written but not executed in the build environment**, which cannot download browsers. Run them locally before trusting them.

## Known limitations

- Paywalled links (e.g. Wiley `pdfdirect`) resolve correctly but are expected to verify as authentication-required. Planned fallback: "Open in new tab", so your own browser session does the fetch.
- Backend tests use faked network responses; no live publisher traffic is tested. The service worker only precaches after a first online visit.
- The rate limiter uses Django's in-process cache, so limits are per worker; use a shared cache (Redis) for multi-worker production.
