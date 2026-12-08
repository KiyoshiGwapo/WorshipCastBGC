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
  sourceId, stageMessage, stageNotes, updatedAt }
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
- The preload exposes a hand-written, typed API (`shared/api.ts`) — no raw `ipcRenderer`.
- Every IPC handler validates its payload with zod before touching a service.
- `wcmedia://` is a privileged local scheme that only serves files inside the managed media
  folder (path traversal is rejected).
- The LAN server binds `0.0.0.0` but:
  - requires a PIN exchange (`POST /api/session`, same-origin only) for every token,
  - requires `Authorization: Bearer <token>` for `/api/state` and `?token=` for the
    WebSocket upgrade,
  - locks a device out for a minute after eight wrong PINs,
  - gives stage clients a read-only socket — commands from them are refused server-side,
  - sends `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `no-store` and
    `noindex` headers,
  - serves only the known page routes and static asset extensions.

## Offline guarantees

- No runtime `fetch`, `<link>` or `<script>` points outside the app.
- Fonts are bundled (`src/assets/fonts`, SIL OFL) instead of downloaded, and the LAN pages use
  system fonts only.
- The KJV and RVR (Spanish) datasets are bundled and imported locally on first run.
- The LAN pages are hand-written ES5-friendly JS; nothing is compiled or downloaded.

`tests/integration/network.test.ts` asserts that the served pages contain no external URLs.
