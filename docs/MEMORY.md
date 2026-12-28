# MEMORY

## Decisions
- 2026-12-28: **PowerPoint slides are imported as pictures made by the installed PowerPoint** (user request; the client's laptop has PowerPoint). A slide in the app holds one text and one picture, so only a picture keeps the original design. The words cannot be edited, and animations and videos do not play. Reading the words out of the file for laptops without PowerPoint was left out, because this client does not need it.
- 2026-12-28: **Imported slides are always 1920x1080, with black bars for other shapes**, because the projector crops pictures to fill the screen.
- 2026-12-28: **Third look: ocean slate and aqua, no purple** (user: "dont use purple or violet like that", "modern cool websites colors"; the assistant chose the colors). It replaces plum and gold. The logo keeps its golden light, on an ocean tile. The purple choices for projected slide backgrounds stay, because the operator picks those.
- 2026-12-23: **Logo: a man praying** (user: "change the logo make it like worship a man like praying"). The assistant drew a kneeling man, a man with raised hands and an outline version, and chose the kneeling one because it says prayer most clearly and still reads at 16 px. It replaces the projector screen with lyric lines.
- 2026-12-23: **Next item keeps the place in the service** (user request; the assistant chose the details). The place survives unplanned content and End slides. It has no keyboard shortcut, so nobody skips an item by accident. An item that cannot be shown is reported and passed over.
- 2026-12-23: **Automatic backups use hard links for media** so closing does not wait for gigabytes of files to be copied. This relies on the app never changing a media file in place. If that ever changes, copy the files instead. Backups made by hand and USB copies are real copies.
- 2026-12-23: **The USB reminder counts only copies on another drive**, after seven days. A copy to USB is refused while slides are live, because it runs in the main process and would freeze the controls. Restoring straight from a USB drive is not built; the folder has to be copied into `backups` first (see TROUBLESHOOTING.md).
- 2026-12-23: **Closing the main window quits the app.** Before, the projector could stay on with no controls, and the closing backup would not have run.
- 2026-12-23: **One background for the whole service, chosen in the Live screen panel** (user request; the assistant chose the design). It is the `slideBackground` setting and travels in `LiveState.background`, not in the slides, so it changes at once without reloading a song. A slide or song with its own picture or color keeps it (`LiveSlide.ownBackground`). The default is still the theme background, so nothing changes until the operator picks one. If a chosen picture is deleted, the theme background returns.
- 2026-12-23: **The ready-made pictures are drawn by our own script**, not downloaded, so there are no photo licences to follow and they work offline.
- 2026-12-23: **Second look: plum and gold, "stained glass"** (user: "make it more cooler like user friendly use different color"; the assistant chose the colors). It replaces the navy and blue look from earlier the same day, which is in commit `e980e46`. Gold is easy to find in a dim room and differs from the red "On air". The rules on contrast, text size and wording did not change. Details in DESIGN.md.
- 2026-12-23: **Laptop and projector only** (user: "we only use that theses system like on laptop then on projector"). The network server is off by default and the phone row on the Dashboard is hidden while it is off. The remote and stage pages stay in the code; turn them on in Settings, Network.
- 2026-12-23: **Own development port, 5623** (user report: another project's login appeared in the WorshipCast window). `isDevelopment()` now needs `NODE_ENV=development`, which only `npm run dev` sets.
- 2026-12-23: **No native rebuild step any more.** better-sqlite3 13 ships binaries that work in Node and Electron, so `rebuild:node`, `rebuild:electron` and `@electron/rebuild` were removed and `npmRebuild` is false.
- 2026-12-23: **`overrides` in package.json** force fixed versions of `tar`, `plist`, `semver` and `minimatch` inside electron-builder. Remove them when electron-builder updates these itself.
- 2026-12-23: **New look: evening navy with one clear blue** (user request: a color for all users, a user-friendly interface; the assistant chose the color). Reasons: green buttons beside red ones are hard to tell apart with red-green color blindness, and blue against red is not; the old 10-11 px grey text was hard to read. Rules: text contrast at least 4.5:1, no text under 12 px, red only for "on air" and destructive actions, amber for warnings, sentence case labels. Tokens are in `tailwind.config.ts` and are mirrored in `public/remote/base.css`; change both. Projected slides and their themes did not change.
- 2026-12-23: **The live panel tells the truth about the projector.** "On air" shows only when slides are live and the projector is on; otherwise it says "Projector is off". The old red "Go Live" button in that panel only opened the projector window, so it is now "Turn on projector". "Go Live" on songs and presentations still sends slides live.
- 2026-12-23: **Random PIN per installation, `4821` retired** (user approved). The old PIN is in the public repository. `SettingsService` replaces it when it finds it and refuses it when typed. The value stays in `shared/constants.ts` as `RETIRED_REMOTE_PIN` only to recognise it.
- 2026-12-23: **A session keeps the role it signed in with.** Stage and remote still share one PIN; a separate stage PIN was considered and closed the same day, because phones are not used.
- 2026-12-23: **PIN rule changes sign every device out**, checked in one place (`NetworkServer.start`), because every settings path ends in a server restart.
- 2026-12-14: **A schedule item is never shown in a different translation than the saved default.** If the default is not installed the operator gets a clear error (recorded 2026-12-23 from git history).
- 2026-12-23: **Git history is one commit by KiyoshiGwapo** (user request), pushed over the old `main`. Commits carry no AI credit lines or AI authors. An earlier try on 2026-12-10 came undone when the old history was merged back in, so never merge an old clone into `main`; clone again instead. The `v1.0.0` release and its tag were deleted from GitHub the same day and replaced by `v1.1.0`, because the tag still pointed to the old history. The old history is kept only on the development computer, in `.git/history-before-2026-12-23.bundle`.
- 2026-12-10: **Security review done** (user request). No malicious code found; weaknesses listed in docs/SECURITY.md and TASKS.md.

- 2026-12-10: **No Docker deployment** (user asked for Docker, then chose "just add RUN-COMMANDS.txt"). The app is Electron (windows, display, IPC), so deployment is the Windows installer. Run/test/build/deploy steps are in `RUN-COMMANDS.txt` at the repo root.

## Docs status (2026-12-23)
The full set is present. DATABASE.md is the file other projects call DATABASE_SETUP.md. Open questions for the user are marked `TODO (ask the user)` in PRD.md and RULES.md.

## Glossary
- LAN pages: stage monitor and remote control served by the app on port 5588.

## Session log
- 2026-12-23: Full check of the project, reliability fixes, Next item, automatic backups, USB reminder.
- 2026-12-23: Redesign, dependency upgrades, phone connection off by default, development port fix, missing docs added.
- 2026-12-23: Second security review and fixes (see SECURITY.md and TASKS.md). Docs corrected: PIN guessing time, git history note, missing 2026-12-13 to 2026-12-15 work.
- 2026-12-10: RUN-COMMANDS.txt added; history rewrite; security review; SECURITY/TASKS/MEMORY docs added.
