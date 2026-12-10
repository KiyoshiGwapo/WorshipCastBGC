# TASKS

## Open
- [ ] Change the default remote PIN `4821` to a random one on first run (or force the operator to set one). *To do by the user:* decide whether first-run PIN generation is wanted. Not implemented.
- [ ] Check the `Origin` header on the WebSocket upgrade and move the token out of the URL query (`electron/network/websocket.ts`). Not implemented.
- [ ] Plan upgrade of `zod` (3 → 4) and `react-router-dom` (6 → 7) to clear `npm audit` high findings. Breaking changes; needs tests and a UI check. *To do by the user:* approve the upgrade.
- [ ] Create the missing project docs (see MEMORY.md 2026-12-10): CLAUDE.md, RULES, PRD, PROJECT_STRUCTURE, DESIGN, DEVELOPMENT_GUIDE. *To do by the user:* confirm project purpose, users and standing rules (marked `TODO (ask the user)`).

## Done
- [x] 2026-12-10: Security code review of electron/, shared/, public/remote/, scripts/ and build config; result in docs/SECURITY.md. The assistant did not run the app, the tests or a penetration test.
