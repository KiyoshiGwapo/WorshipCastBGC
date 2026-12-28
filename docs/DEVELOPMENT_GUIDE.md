# Development guide

## Daily routine
```bash
npm ci
npm run dev
npm run typecheck && npm run lint && npm test && npm run test:e2e
```
`npm run test:e2e` needs `npx playwright install chromium` once. To run the app without touching real data, set `WC_DATA_DIR` to an empty folder first.

Temporary files from these commands go in `Temporary Folders/`, which is not in git.

## Add a screen
1. Create `src/features/<area>/` with the page and an `index.ts`.
2. Add the route in `src/app/router.tsx` and the link in `src/components/layout/Sidebar.tsx`.
3. Follow `docs/DESIGN.md` and check the screen at 1180 x 720.

## Call the main process from a screen
1. Channel name in `shared/channels.ts`, and the same one in `electron/preload/index.ts`. A test compares the two lists.
2. Type in `shared/api.ts`.
3. Zod check in `electron/ipc/schemas.ts` and handler in `electron/ipc/handlers/`.
4. Rules go in a service, not in the handler.

## Add a database table or column
1. Add a new file in `electron/database/migrations/` and register it there.
2. Put the SQL in a repository in `electron/database/repositories/`.
3. Add an integration test. Update `docs/DATABASE.md`.

## Add a setting
1. Field in `AppSettings` (`shared/models.ts`).
2. Default and clean-up in `electron/services/settings-service.ts`.
3. Check in `settingsPatchSchema` (`electron/ipc/schemas.ts`).
4. Control in `src/features/settings/SettingsPage.tsx`.

## Tests
- `tests/unit`: pure code and settings.
- `tests/integration`: real SQLite in a temporary folder and the real network server.
- `tests/e2e`: the phone and stage pages in a real browser.

## Troubleshooting
- `NODE_MODULE_VERSION` or `invalid ELF header`: `node_modules` is from an old version. Run `npm ci`.
- A different project appears in the WorshipCast window: it is using port 5623. Stop it, or change the port in `vite.config.ts`, `package.json` and `WC_DEV_SERVER_PORT`.
- More: `docs/TROUBLESHOOTING.md`.
