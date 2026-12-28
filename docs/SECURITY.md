# SECURITY — WorshipCastBGC

Last checked: 2026-12-28 (see the result below). Last full review: 2026-12-23 (code review by the assistant, plus tests against the real LAN server code; the installed app itself was not run). First review: 2026-12-10.

## Model
- Offline-first desktop app (Electron). No outbound internet calls, no accounts, no cloud.
- Renderer windows: `contextIsolation`, `sandbox`, `webSecurity` on; `nodeIntegration` off; `<webview>` refused; new windows denied; external links open only `http(s)` in the system browser (`electron/main/security.ts`, `electron/windows/base-window.ts`).
- All IPC input is validated with Zod (`electron/ipc/validate.ts`, `schemas.ts`). The preload exposes a fixed API only.
- Media is served through `wcmedia://` and confined to the managed media folder (`isPathInside`).

- One feature starts another program: the PowerPoint import runs Windows PowerShell with a fixed script (`electron/services/powerpoint-converter.ts`). The file path is passed as an environment variable, never as part of the command. Macros are switched off, and PowerPoint opens a read-only copy. As with opening any file, only import files from people you trust.

## LAN server (stage monitor + remote control)
- Off by default since 2026-12-23. When it is off, nothing listens on the network.
- When on, it binds to `0.0.0.0` on port 5588 (changeable). Plain HTTP/WS, no TLS: anyone on the same Wi-Fi can sniff the PIN and token.
- A PIN is exchanged at `POST /api/session` for a random 24-byte token (12 h life). WebSocket requires the token. Every message is Zod-validated, messages over 4 KB are refused, and a message over 16 KB closes the connection. The token travels in the `Sec-WebSocket-Protocol` header, never in an address, and pages from other sites are refused (403).
- The role (`stage` or `remote`) is fixed at sign-in. A stage token is refused as a remote (403), and a sign-in without a role is read-only. Both roles use the same PIN, so anyone who knows the PIN can sign in as a remote.
- Every installation generates its own random 4-digit PIN. The old fixed PIN `4821` is public, so it is replaced when found (old installs, restored backups) and refused when typed.
- Changing the PIN, turning "Require the PIN" on or off, and resetting settings sign every device out (`NetworkServer.start`).
- Malformed or unknown WebSocket upgrade requests are answered with 400/404 and closed; they cannot raise an error in the app.
- PIN compare is constant-time. After 8 wrong PINs a device is locked for 60 s, and again after every further wrong PIN until it signs in correctly.
- LAN pages send a strict CSP, `X-Frame-Options: DENY`, `nosniff`, no referrer; the page code uses `textContent`, not HTML injection.

## Secrets
- No API keys or secrets in the repo. `.env.example` has non-secret options only; `.env` is git-ignored.
- The remote PIN is stored in the local settings database, never logged.

## Review result (2026-12-10)
No malicious code found: no `eval`, no child processes, no obfuscated code, no hidden network calls, no committed binaries or scripts. Only URLs in the code are `127.0.0.1`/local-IP ones.

## Review result (2026-12-23)
No secrets in the code or among the files in git history. Four problems were found and fixed the same day, each with a test that failed first:
1. A malformed WebSocket upgrade, sent without a PIN, raised an uncaught error in the main process.
2. Every installation started with the public PIN `4821`, and "Reset settings" went back to it.
3. A stage session could reconnect as a remote and change slides.
4. Devices that joined while the PIN was off stayed signed in after it was turned on.

Fixed later the same day:
5. The WebSocket did not check the `Origin` header, and the token was in the address.
6. A signed-in device could send a message of up to 100 MB.
7. A development start loaded any page that answered on port 5173, with access to the app's functions. An installed app was never affected.
8. Electron 33 was out of support. It is now 45, and `npm audit` reports 0 findings (it was 33).

## Check result (2026-12-28)
No known vulnerabilities, malicious code or viruses found.
- `npm audit`: 0 findings. `npm audit signatures`: all 636 packages have valid registry signatures.
- All tracked code was searched for risky calls, outside addresses, secrets, hidden characters and program files. The files for windows, network, IPC checks and backups were read in full.
- Microsoft Defender found no threats in the source folders, the built app or `release/WorshipCastBGC-Setup.exe` (1.1.0, SHA-256 `4E17074E23FBE2D69D9678789BE00008024D1B8022F0558F8EC87A32E125422E`).
- The packaged app (`release/win-unpacked`) is identical to a fresh build of commit `dfb3682`, and its 113 libraries match the verified packages.
- Installer 1.1.1, built later the same day, was also scanned with no threats found. SHA-256 `442031BFE01F8B6E2869DCEF4A5D211D91A405E383791014A7F126780354D321`.
- Installer 1.1.2, the same day: no threats found. SHA-256 `3226672323E59A41D9876B79A88C13F560692C090E49BF724813599D6D3E77B0`.
- Installer 1.2.0, the same day: no threats found. SHA-256 `C21CB9D2480EA852F41D45A8CF012BBEC26891204B96B11D64B69FA07A7E0F62`.
- Installer 1.2.1, the same day: Microsoft Defender found no threats. SHA-256 `7F8BEA8174E02D743DCD906FE0E4B286107B7674060B259FB0792B1EF5CD2B0A`.
- Not done: a penetration test, a scan with other antivirus programs, or running the installer.

## Known weaknesses (accepted)
The first three matter only when the phone connection is turned on.
1. The stage monitor and the remote share one PIN, so the PIN given to a stage tablet also unlocks the remote.
2. The PIN lockout is per IP address. One device needs up to about 7 days to try every 4-digit PIN, but someone using many addresses is faster. A longer PIN (up to 8 digits) helps.
3. LAN traffic is unencrypted (acceptable on a private church network; do not expose the port to the internet).
4. The installer is not code-signed, so Windows shows a SmartScreen warning.
5. Electron needs an upgrade about twice a year to stay supported. Run `npm audit` before each release.
