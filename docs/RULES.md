# RULES

## Working rules
1. **Offline always.** Nothing the app needs during a service may use the internet.
2. **Laptop and projector first.** Phones are optional. The network server stays off by default (user, 2026-12-23).
3. **The user's data is not ours to change.** Never open, edit or delete `%APPDATA%\WorshipCastBGC` from a script or a test. Tests use temporary folders (`WC_DATA_DIR`).
4. **Database changes go through a new migration** in `electron/database/migrations/`. Never edit a migration that has shipped.
5. **Never read or commit secrets**: `.env`, certificates, passwords. The repository is public.
6. **Commit and push only when the user asks.**
7. **Ask before deleting** anything the assistant did not create.
8. **Bible texts and songs need a clear licence.** Record the source in `docs/ATTRIBUTION.md`.

## Process
1. Read `docs/TASKS.md` and the docs for the area you will change.
2. For new behaviour, write a test and see it fail. Then write the code.
3. Run typecheck, lint, `npm test` and `npm run test:e2e`.
4. Update TASKS, MEMORY and every other doc the change touches.
5. Tell the user plainly what changed, what was not checked, and what they must do.

## Style
- Dates are absolute, in the form `2026-12-23`.
- Text on screen uses plain words and sentence case. See `docs/DESIGN.md`.
- Prettier and ESLint decide the code style. No warnings are allowed.

TODO (ask the user): any other standing rules for this project.
