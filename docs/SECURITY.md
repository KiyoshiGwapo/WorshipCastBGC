# SECURITY — WorshipCastBGC

Last reviewed: 2026-12-10 (code review by the assistant; no penetration test, nothing run against a live install).

## Model
- Offline-first desktop app (Electron). No outbound internet calls, no accounts, no cloud.
- Renderer windows: `contextIsolation`, `sandbox`, `webSecurity` on; `nodeIntegration` off; `<webview>` refused; new windows denied; external links open only `http(s)` in the system browser (`electron/main/security.ts`, `electron/windows/base-window.ts`).
- All IPC input is validated with Zod (`electron/ipc/validate.ts`, `schemas.ts`). The preload exposes a fixed API only.
- Media is served through `wcmedia://` and confined to the managed media folder (`isPathInside`).

## LAN server (stage monitor + remote control)
- Binds to `0.0.0.0` on port 5588 (changeable). Plain HTTP/WS, no TLS: anyone on the same Wi-Fi can sniff the PIN and token.
- A PIN is exchanged at `POST /api/session` for a random 24-byte token (12 h life). WebSocket requires the token. Only the `remote` role can send commands; every message is Zod-validated and capped at 4 KB.
- PIN compare is constant-time. After 8 wrong PINs a device is locked for 60 s.
- LAN pages send a strict CSP, `X-Frame-Options: DENY`, `nosniff`, no referrer; the page code uses `textContent`, not HTML injection.

## Secrets
- No API keys or secrets in the repo. `.env.example` has non-secret options only; `.env` is git-ignored.
- The remote PIN is stored in the local settings database, never logged.

## Review result (2026-12-10)
No malicious code found: no `eval`, no child processes, no obfuscated code, no hidden network calls, no committed binaries or scripts. Only URLs in the code are `127.0.0.1`/local-IP ones.

Known weaknesses (see TASKS.md):
1. Default PIN is the fixed `4821` (`shared/constants.ts`). Change it in Settings → Network.
2. 4-digit PIN with a per-IP lockout can still be guessed in about 20 minutes by one device.
3. WebSocket upgrade does not check the `Origin` header (the token is still required) and the token is passed in the URL query.
4. `npm audit --omit=dev`: `react-router(-dom)` 6.x and `zod` 3.x report high advisories (open redirect / SSR hydration / ReDoS; Zod memory exhaustion on oversized collections). The app does no SSR and uses hash/local routing only, so exposure is low, but fixes need a major upgrade.
5. LAN traffic is unencrypted (acceptable on a private church network; do not expose the port to the internet).
