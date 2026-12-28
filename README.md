# WorshipCastBGC

An offline-first church presentation app for Windows: songs, scripture, presentations and
media projected to a full-screen output, with a stage monitor and phone remote control over
the local network. Everything runs on the church laptop — no account, no cloud, no internet
connection required during a service.

![Application icon](build/icon.png)

## What it does

- **Songs** — verse/chorus/bridge sections, automatic slide pagination, keys, CCLI numbers,
  search, duplicating, JSON import and export.
- **Scripture** — the King James Version (English) and Reina-Valera 1909 (Spanish) ship with the
  app, with fast reference lookup (`John 3:16-18`), full-text search, and more translations can
  be imported from JSON files.
- **Presentations and schedules** — build one-off slide decks or order a whole service from
  songs, passages, media and announcements. **Next item** goes through the service.
- **PowerPoint import** — brings .pptx, .ppt, .ppsx and .pps files in as slide pictures. Needs
  Microsoft PowerPoint on the laptop.
- **Live output** — a second window on a projector or second screen, with themes (fonts,
  colours, outline, backgrounds), black screen, clear text, a church logo you choose in Settings, transitions and keyboard
  shortcuts.
- **Stage monitor** — `/stage` on the LAN shows the current and next slide, the operator's
  notes and messages, in large readable type with an automatic text fit.
- **Remote control** — `/remote` on a phone drives next/previous, jump to slide, black, clear
  and restore, and shows a live preview. PIN protected, one session per device.
- **Local library** — media files are copied into a managed folder and referenced by file
  name, so backups and updates never break a presentation.
- **Backups** — made automatically when the app closes, or with one click; the app reminds you
  to copy them to a USB drive. Restore refuses anything that does not pass an integrity check
  and keeps the data it replaces.

## Requirements

- Windows 10 or 11 (x64) for the installer.
- Microsoft PowerPoint, only for importing PowerPoint files.
- Node.js 22.12 or newer (developed on Node 24) and npm for development and building.
- No internet connection is needed at runtime. The only network traffic is the LAN server
  this app starts itself.

## Quick start (development)

```bash
npm ci
npm run dev
```

`npm run dev` starts Vite on port 5623 and launches Electron once the dev server answers.
It compiles the main process first. The interface updates while you edit; after a change in
`electron/` or `shared/`, stop it and run `npm run dev` again.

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
| `npm run build:win` | Build everything and produce `release/WorshipCastBGC-Setup.exe` |
| `node scripts/generate-icon.mjs` | Redraw the logo: `build/icon.ico`, `build/icon.png` and `src/assets/logo.svg` |
| `node scripts/generate-backgrounds.mjs` | Redraw the ready-made slide backgrounds |

## Build the installer

On a Windows computer, in the project folder:

```bash
npm ci
npm run build:win
```

This creates `release/WorshipCastBGC-Setup.exe`. The `release` folder is not in the repository,
so build the installer again after each change.

To update a computer that already has the app, make a backup in the app first, then run the new
installer over the old version. Songs, media and settings are kept. Windows may warn about an
unknown publisher because the installer is not signed: choose **More info**, then **Run anyway**.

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
running and only when enabled in **Settings → Remote control & stage monitor**. It is off by default: a laptop with a
projector does not need it.

| Page | Address | Purpose |
| --- | --- | --- |
| Landing | `http://<laptop-ip>:5588/` | Links and QR code |
| Stage | `http://<laptop-ip>:5588/stage` | Confidence monitor (read-only) |
| Remote | `http://<laptop-ip>:5588/remote` | Phone remote (control) |

The pages are plain local HTML/CSS/JS with no CDN, no external fonts and no build step — they
work on a phone with no internet, only Wi-Fi to the laptop. The remote asks for the PIN
(random for each installation, shown in Settings). Eight wrong attempts lock that device out for a
minute; sessions last 12 hours.

The server answers only same-origin requests, requires a session token for every API call and
WebSocket, and refuses cross-origin writes.

A guide to the remote is on the **Remote control** page in the app.

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — processes, data flow, why things are where they are.
- [Database](docs/DATABASE.md) — schema, migrations, backup/restore.
- [Module guide](docs/MODULE_GUIDE.md) — what each folder and service owns.
- [Installation](docs/INSTALLATION.md) — building the Windows installer and deploying it.
- [Install and update guide (PDF)](docs/INSTALL-AND-UPDATE-GUIDE.pdf) — steps for the client laptop, first install and updates.
- [Security](docs/SECURITY.md) — the security model and known weaknesses.
- [Design](docs/DESIGN.md) — colours, logo and interface rules.
- [Tasks](docs/TASKS.md) — what is open and what was done.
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
