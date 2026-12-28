# Project structure

`docs/MODULE_GUIDE.md` says what each service owns. This file is the map.

```
electron/                 main process (Node.js side)
  main/                   startup, windows, displays, security, wcmedia:// protocol
  windows/                operator, projector and stage windows
  preload/                the only bridge between the interface and the main process
  ipc/                    message handlers and their Zod checks
  services/               rules: songs, Bible, media, themes, live output, settings, backup
  database/               SQLite connection, migrations, repositories (all SQL), first-run content
  network/                optional server for the phone remote and stage page (off by default)
  utils/                  paths, files, logger, errors
shared/                   types and pure helpers used by both sides
src/                      interface (React)
  app/                    routes and providers
  components/             shared parts: layout, live panel, buttons, dialogs
  features/<area>/        one folder per screen
  stores/                 shared state (Zustand)
  styles/globals.css      buttons, inputs, cards, badges
public/remote/            pages for phones and stage screens, plain HTML, CSS and JS
public/sample-data/       bundled Bible texts
tests/unit, integration   Vitest
tests/e2e                 Playwright tests of the phone and stage pages
scripts/                  icon, slide backgrounds, Bible conversion, clean, temp folder
Temporary Folders/        temporary files while building and developing, not in git
build/                    installer icons
artifacts/                screenshots, taken before the 2026-12-28 colours
docs/                     project docs
dist/, out/, release/     build results, not in git
```

## One example: "Next slide"
1. The operator presses **Next slide** in `src/components/layout/RightPanel.tsx`.
2. The live store calls `window.worshipcast.live`, which `electron/preload/index.ts` provides.
3. A handler in `electron/ipc/handlers/` checks the sender and the input.
4. `LiveService` moves to the next slide. It is the only owner of what is on screen.
5. `electron/main/index.ts` sends the new state to the operator, projector and stage windows.
