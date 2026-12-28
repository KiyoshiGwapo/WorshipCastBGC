# Architecture

WorshipCastBGC is an Electron application with a React renderer. It is built for one job:
make sure that whatever the operator selects is on the projector, immediately, and stays
correct across every surface — operator window, projector, stage monitor, phone remote.

## Processes

```
┌──────────────────────────── main process (Node) ────────────────────────────┐
│                                                                             │
│  windows/            LiveService (single source of truth)                   │
│  ├─ operator         ├─ projector window  (renders LiveState)               │
│  ├─ projector  ◄─────┤                                                      │
│  └─ stage window     └─ LAN server (Express + ws) ──► phone browsers         │
│                                                                             │
│  services/  songs · bible · themes · media · import/export · backup         │
│  database/  SQLite via better-sqlite3, migrations, repositories             │
│  ipc/       validated request handlers (zod) for the renderer               │
└─────────────────────────────────────────────────────────────────────────────┘
        ▲ IPC (contextBridge)                    ▲ HTTP + WebSocket
        │                                       │
┌───────┴────────────┐              ┌───────────┴───────────────┐
│ React renderer     │              │ /stage  and  /remote      │
│ (operator UI)      │              │ plain local HTML/CSS/JS   │
└────────────────────┘              └───────────────────────────┘
```

- **Main process** owns all state and all files. The renderer never reads SQLite, never
  touches the media folder and never opens a network socket.
- **Renderer** is a pure view: it fetches through `window.worshipcast` (typed in
  `shared/api.ts`), keeps UI state in Zustand stores, and re-renders on pushed events.
- **LAN pages** are static files served by the main process. They speak the same live state
  over a WebSocket, so a phone and the projector always agree.

## The single source of truth

`electron/services/live-service.ts` holds one `LiveState`:

```ts
{ isLive, isBlack, isClear, showLogo, slides[], index, sourceTitle, sourceType,
  sourceId, stageMessage, stageNotes, background, service, updatedAt }
```

Every mutation (`load`, `next`, `previous`, `goTo`, `setBlack`, `setClear`, `setLogo`,
`restore`, `stop`, `setStageMessage`, `setStageNotes`) returns the new state and emits it to
subscribers. In `electron/main/index.ts` those subscribers are:

1. `windows.broadcastLiveState(state)` — pushes `event:live-state` to the operator and
   projector windows.
2. `network.broadcastLiveState(state)` — pushes the same JSON to every connected stage and
   remote client.

This is why a monitor that is plugged in mid-service, a projector window that was closed and
reopened, or a phone that just reconnected all show the current slide without any special
case: each surface asks for (or is sent) the same snapshot.

Those two broadcast calls live in `electron/main/index.ts`, **not** inside `NetworkServer`.
The network layer only knows how to send to its own clients, which keeps it testable without
a window manager; `tests/integration/network.test.ts` recreates that one line of wiring.

## The place in a service

`LiveState.service` remembers which service item was shown last. It stays when the operator
shows something else or ends the slides, so **Next item** (`live:next-schedule-item`) can
continue the service. `LiveContentService.nextScheduleItem` reads the saved service each time,
so edits made during the service count. An item that cannot be shown is reported and skipped;
the slides on screen stay. Items are matched by service id and item id, because a duplicated
service shares item ids.

## When something goes wrong during a service

- **A window crashes.** `window-manager.ts` opens a crashed projector window again on the same
  screen with the current slide, and reloads a crashed operator window. Each is tried at most
  three times in a minute. After that the projector is shown as off with an explanation.
- **The laptop would go to sleep.** While the projector is on, `display-awake.ts` asks Windows
  to keep the screens on.
- **Closing.** Closing the operator window quits the app. `shutdown.ts` stops the network
  server, makes the automatic backup and closes the database, in that order.

## Why black / clear restore on "next"

An operator pressing *Next* expects the congregation to see the next slide, even if the
screen was blacked out. `next()`, `previous()` and `goTo()` therefore always clear `isBlack`
and `isClear`. `setBlack(true)` also drops `isClear`, so the two never contradict each other.
`restore()` clears both without moving.

## Slide generation

Slides are built in the main process from a source (song, passage, presentation, media,
announcement) by `shared/slide-builder.ts`, using the pagination helpers in `shared/text.ts`.
Both are pure and shared with the renderer, so the operator preview and the projector
paginate identical text into identical slides.

A song section becomes one or more `LiveSlide`s (`maxLinesPerSlide` from the active theme).
Each passage verse becomes a slide with `Book chapter:verse (TRANSLATION)` when references
are enabled. Per-slide style overrides are merged onto the theme by `mergeThemeSettings`.

Media is referenced by file name and resolved to a `wcmedia://` URL **only when the file
exists**; a missing file falls back to the theme background rather than rendering a broken
image.

## Security model

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, blocked navigation and
  window opening, refused permissions and no remote content anywhere (see
  `electron/main/security.ts`). A strict Content-Security-Policy (`default-src 'self'`, no
  inline scripts, `object-src 'none'`) is injected into the built `index.html` by
  `vite.config.ts`.
- The PowerPoint import is the only feature that starts another program: Windows PowerShell
  with a fixed script that drives the installed PowerPoint (see `docs/SECURITY.md`).
- The preload exposes a hand-written, typed API (`shared/api.ts`) — no raw `ipcRenderer`.
- Every IPC handler validates its payload with zod before touching a service.
- `wcmedia://` is a privileged local scheme that only serves files inside the managed media
  folder (path traversal is rejected).
- The LAN server is off by default. When it is on it binds `0.0.0.0` but:
  - requires a PIN exchange (`POST /api/session`, same-origin only) for every token,
  - requires a token for `/api/state` (`Authorization: Bearer <token>`) and for the
    WebSocket upgrade (second subprotocol). A token in an address is refused,
  - refuses a WebSocket opened by a page from another site, and closes a connection that sends
    more than 16 KB in one message,
  - locks a device out for a minute after eight wrong PINs,
  - fixes the role at sign-in: stage clients get a read-only socket, commands from them are
    refused server-side, and a stage token cannot open a remote connection,
  - signs every device out when the PIN, or whether it is required, changes,
  - sends `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `no-store` and
    `noindex` headers,
  - serves only the known page routes and the files in the bundled `remote` folder.

## Offline guarantees

- No runtime `fetch`, `<link>` or `<script>` points outside the app.
- Fonts are bundled (`src/assets/fonts`, SIL OFL) instead of downloaded, and the LAN pages use
  system fonts only.
- The KJV and RVR (Spanish) datasets are bundled and imported locally on first run.
- The LAN pages are hand-written ES5-friendly JS; nothing is compiled or downloaded.

`tests/integration/network.test.ts` asserts that the served pages contain no external URLs.
