# Module guide

Where to change what. Read this before adding a feature so it lands in the layer that already
owns that responsibility.

## `shared/`

Code imported by **both** processes. Must stay free of Node and DOM APIs.

| File | Responsibility |
| --- | --- |
| `models.ts` | Every persistent and transport type (Song, BiblePassage, LiveState, AppSettings…) |
| `api.ts` | The contract the preload exposes to the renderer (`WorshipCastApi`) |
| `channels.ts` | IPC channel names (`IPC`, `IPC_EVENTS`) — must match the preload table |
| `constants.ts` | Defaults: port `5588`, the retired public PIN, slide limits, categories, session TTL |
| `text.ts` | Line handling, pagination, reference formatting, sorting, wrapping |
| `song.ts` | Section types, labels, normalisation, lyric previews |
| `slides.ts` | Slide factory/normaliser and style clamping |
| `slide-builder.ts` | Song/passage/presentation/media/announcement → `LiveSlide[]` |
| `themes.ts` | Default theme settings, merge helper, built-in theme presets |
| `backgrounds.ts` | The ready-made pictures and plain colours offered behind slides |
| `realtime.ts` | WebSocket message shapes used by the LAN pages and the server |

## `electron/database/`

Connection, migrations, repositories and first-launch seeds. Only repositories contain SQL.
`DatabaseContext` (in `index.ts`) is created once in `electron/main/index.ts` and passed to
services.

## `electron/services/`

Business rules, no UI and no IPC wiring.

| Service | Owns |
| --- | --- |
| `SongService` | Validation, search, duplicate, categories, import/export hooks |
| `BibleService` | Translations, references, search, dataset import + licence handling |
| `ThemeService` | Built-in themes, default theme, creating/duplicating/removing |
| `MediaService` | Copying files into the managed folder, naming, missing-file detection, `wcmedia://` URLs |
| `LiveService` | The projected state (see Architecture) |
| `LiveContentService` | Turning a song/passage/presentation/media/schedule item into slides and sending it live |
| `PowerPointImportService` | Turning a PowerPoint file into a presentation of slide pictures; `powerpoint-converter.ts` drives the installed PowerPoint |
| `SettingsService` | Typed settings with defaults, random PIN per installation, refusal of the retired PIN |
| `BackupService` | Backups by hand, on closing and to a USB drive; validation, restore, clean-up of old automatic ones |
| `ImportExportService` | Song JSON export and tolerant import (`parseSongImport`) |

## `electron/main/`

Process lifecycle and windows.

- `index.ts` — startup order: paths → logger → security → database → services → IPC →
  windows → LAN server → seeds; plus the two live-state broadcast subscribers.
- `app-lifecycle.ts` — quit/relaunch, single instance; holds every quit until shutdown is done.
- `shutdown.ts` — the closing order: network server, automatic backup, database.
- `display-awake.ts` — keeps the screens on while the projector is on.
- `restart-limiter.ts` — how often a crashed window may be brought back.
- `window-manager.ts` — operator, projector and stage windows, display selection, crash
  recovery, IPC broadcasting.
- `windows/` — one class per window (base window handles common options/CSP origin).
- `security.ts` — per-window hardening (no navigation, no webviews, no permissions).
- `media-protocol.ts` — the `wcmedia://` scheme, restricted to the media folder.
- `display-manager.ts` — enumerating and labelling monitors.

## `electron/utils/`

Paths, file helpers, the logger, error types, file dialogs and picture sizes.

## `electron/ipc/`

Two halves:

- `handlers/` — thin adapters: validate with zod, call a service, return a result.
- `schemas.ts` — the zod payload schemas. A new IPC call needs a schema, a handler and a
  preload method.

`electron/preload/index.ts` repeats the channel names (sandboxed preloads cannot import a
bundler runtime). `tests/unit/preload-channels.test.ts` fails if the two lists drift.

## `electron/network/`

- `server.ts` — Express app, HTTP server, page router mount, status/QR code, start/stop.
- `routes/page-routes.ts` — `/`, `/stage`, `/remote` and the files of the bundled `remote` folder.
- `routes/api-routes.ts` — `/api/status`, `/api/session`, `/api/state`.
- `websocket.ts` — upgrade auth, role handling, command validation, broadcast.
- `security.ts` — `SessionStore` (PIN exchange, tokens and their role, lockout), same-origin check and client id normalisation.
- `ip-discovery.ts` — LAN addresses for the URL shown to the operator.

## `src/` (renderer)

- `app/` — providers, router, layout shell.
- `features/<area>/` — pages and their components: dashboard, songs, bible, presentations,
  schedules, media, themes, projector, stage-monitor, remote-control, backups, settings.
- `components/` — shared presentational pieces (`common`, `layout`, `feedback`).
- `stores/` — Zustand stores: app toasts, live state, settings, and per-feature UI state.
- `services/api.ts` — the single typed wrapper around `window.worshipcast`.
- `hooks/` — keyboard shortcuts and other cross-cutting hooks.
- `styles/` — Tailwind entry point, CSS variables, print/slide styles.

The renderer never computes slide text itself for output: it displays `LiveState` received
from the main process and uses the shared helpers only for editor previews.

## `public/remote/`

The LAN pages, served byte-for-byte. No build step, no imports, no CDN.

- `common.js` — `WC` helpers: session tokens, API calls, WebSocket client, PIN gate.
- `stage.html/css/js` — read-only confidence monitor with lyric auto-fit.
- `remote.html/css/js` — phone remote with live preview and transport controls.
- `base.css` — shared tokens, reset, focus styles, `[hidden]` fix.

## `tests/`

- `unit/` — pure helpers, preload channel parity, session/PIN security, song import.
- `integration/` — real SQLite databases in temp folders, the real `NetworkServer` on a
  random port with real HTTP and WebSocket clients, the live service, backups.
- `helpers/` — shared fixtures (temporary database).

## Adding a feature — checklist

1. Type in `shared/models.ts`; channel in `shared/channels.ts`.
2. SQL in a repository (new migration if the schema changes); rules in a service.
3. zod schema + handler in `electron/ipc/`; method in the preload and `shared/api.ts`.
4. Store/action and UI in `src/features/…`.
5. Tests: unit for pure logic, an integration test when the database or network is involved.
6. `npm run typecheck && npm run lint && npm test`.
