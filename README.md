# WorshipCastBGC

An offline-first church presentation app for Windows: songs, scripture, presentations and
media projected to a full-screen output, with a stage monitor and phone remote control over
the local network. Everything runs on the church laptop — no account, no cloud, no internet
connection required during a service.

![Application icon](build/icon.png)

## What it does

- **Songs** — verse/chorus/bridge sections, automatic slide pagination, keys, CCLI numbers,
  search, duplicating, JSON import and export.
- **Scripture** — the King James Version ships with the app (31,102 verses), with fast
  reference lookup (`John 3:16-18`), full-text search, and additional JSON translations can be
  imported.
- **Presentations and schedules** — build one-off slide decks or order a whole service from
  songs, passages, media and announcements.
- **Live output** — a second window on a projector or second screen, with themes (fonts,
  colours, outline, backgrounds), black screen, clear text, logo, transitions and keyboard
  shortcuts.
- **Stage monitor** — `/stage` on the LAN shows the current and next slide, the operator's
  notes and messages, in large readable type with an automatic text fit.
- **Remote control** — `/remote` on a phone drives next/previous, jump to slide, black, clear
  and restore, and shows a live preview. PIN protected, one session per device.
- **Local library** — media files are copied into a managed folder and referenced by file
  name, so backups and updates never break a presentation.
- **Backups** — one click copies the database plus the whole media library into a verified
  folder; restore refuses anything that does not pass an integrity check.

## Requirements

- Windows 10 or 11 (x64) for the installer.
- Node.js 20 or newer (developed on Node 24) and npm for development and building.
- No internet connection is needed at runtime. The only network traffic is the LAN server
  this app starts itself.

## Quick start (development)

```bash
npm install
npm run dev
```

`npm run dev` starts Vite on port 5173 and launches Electron once the dev server answers.
The renderer and main process both hot-reload.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite + Electron in development |
| `npm run build` | Typecheck, build the renderer (`dist/`) and compile the main process (`out/`) |
| `npm start` | Launch Electron against an existing build |
| `npm test` | Vitest unit and integration suite (real SQLite, real HTTP/WebSocket server) |
| `npm run test:e2e` | Playwright: drives `/stage` and `/remote` against the real LAN server. Needs `npx playwright install --with-deps chromium` once (the `--with-deps` part installs the browser's system libraries) |
| `npm run typecheck` | Strict TypeScript for renderer, main and tooling projects |
| `npm run lint` | ESLint with zero warnings allowed |
| `npm run format` / `format:check` | Prettier |
| `npm run build:win` | Rebuild native modules for Electron and produce `release/WorshipCastBGC-Setup.exe` |
| `npm run rebuild:node` | Point `better-sqlite3` back at Node's ABI after a Windows build |
| `node scripts/generate-icon.mjs` | Regenerate `build/icon.ico` and `build/icon.png` |

> `build:win` rebuilds `better-sqlite3` for Electron's ABI. Run `npm run rebuild:node`
> afterwards if you want to keep running the Vitest suite against Node. This also applies
> after any packaging attempt (`electron-builder --win`): it replaces the native module in
> `node_modules` with the Windows build, and `npm test` then fails with
> `invalid ELF header` until you rebuild.

## First run

On first launch the app creates its data folder, applies the database schema, installs the
built-in themes, imports the bundled KJV and adds a few sample songs, one sample presentation
and one sample service schedule so the workspace is not empty. Sample rows are marked and can
be deleted; nothing is re-created after the first launch.

## Data locations

Everything lives in one folder: `%APPDATA%\WorshipCastBGC` (set `WC_DATA_DIR` to use another
folder, for example for a portable install).

```
%APPDATA%\WorshipCastBGC\
  worshipcast.db        SQLite database (WAL mode)
  media\                managed media library
  backups\              verified backup folders
  logs\worshipcast.log  rotating log file
```

Uninstalling never deletes this folder, and installing a new version keeps it.

## LAN pages

The app starts a local HTTP + WebSocket server (default port `5588`) only while it is
running and only when enabled in **Settings → Network**.

| Page | Address | Purpose |
| --- | --- | --- |
| Landing | `http://<laptop-ip>:5588/` | Links and QR code |
| Stage | `http://<laptop-ip>:5588/stage` | Confidence monitor (read-only) |
| Remote | `http://<laptop-ip>:5588/remote` | Phone remote (control) |

The pages are plain local HTML/CSS/JS with no CDN, no external fonts and no build step — they
work on a phone with no internet, only Wi-Fi to the laptop. The remote asks for the PIN
(default `4821`, change it in Settings). Eight wrong attempts lock that device out for a
minute; sessions last 12 hours.

The server answers only same-origin requests, requires a session token for every API call and
WebSocket, and refuses cross-origin writes.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — processes, data flow, why things are where they are.
- [Database](docs/DATABASE.md) — schema, migrations, backup/restore.
- [Module guide](docs/MODULE_GUIDE.md) — what each folder and service owns.
- [Installation](docs/INSTALLATION.md) — building the Windows installer and deploying it.
- [Troubleshooting](docs/TROUBLESHOOTING.md) — the problems a church operator actually hits.
- [Attribution](docs/ATTRIBUTION.md) — third-party libraries and the bundled Bible text.

## Project layout

```
electron/       main process: windows, database, services, IPC, LAN server
shared/         types and pure helpers used by both processes
src/            React renderer (operator workspace)
public/remote/  the LAN pages, served as-is
public/sample-data/  bundled Bible datasets (KJV + RVR)
tests/          Vitest unit and integration tests
build/          installer resources (icon)
scripts/        icon generation, Bible conversion, clean
```
