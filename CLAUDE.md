# CLAUDE.md

Rules and quick guide for AI agents working on WorshipCastBGC. The full rules are in `docs/RULES.md`.

## What this is
An offline church presentation app for Windows: one laptop, one projector. The operator picks songs, Bible passages and slides on the laptop, and the projector shows them. Electron, React, TypeScript and SQLite. No internet, no accounts, no cloud.

The church uses only the laptop and the projector (user, 2026-12-23). The phone remote and the network stage page exist in the code but are off by default.

## Read first
1. `docs/RULES.md`
2. `docs/TASKS.md`: what is open
3. `docs/PRD.md`: what is built and what is not wanted
4. `docs/ARCHITECTURE.md` and `docs/PROJECT_STRUCTURE.md`: where things live
5. `docs/DESIGN.md`: before any interface work
6. `docs/MEMORY.md`: past decisions; search it by topic

## Commands
| Command | Use |
| --- | --- |
| `npm ci` | install |
| `npm run dev` | run in development |
| `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e` | checks before saying a change is done |
| `npm run build:win` | build `release/WorshipCastBGC-Setup.exe` |

## Must follow
- While building or developing, temporary files go only in `Temporary Folders/` in the project (user, 2026-12-28). The npm scripts do this through `scripts/with-temp.mjs`; put your own scripts and test data there too.
- Ask before opening the app, a visible browser or anything else on the user's screen (user, 2026-12-28).
- Do not commit or push unless the user asks. The GitHub repository is public.
- Never read `.env` files and never put secrets or personal data in the repository.
- Never touch the real data folder `%APPDATA%\WorshipCastBGC`. Set `WC_DATA_DIR` to a temporary folder when you run the app.
- The app must keep working with no internet. Do not add online services, CDNs or remote fonts.
- Write the test first for new behaviour, and update the docs in the same change.
