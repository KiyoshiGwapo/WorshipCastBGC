# MEMORY

## Decisions
- 2026-12-10: **Git history rewritten locally** (user request): removed Codebuff and Claude `Co-Authored-By` trailers and the "Generated with Codebuff" lines, set author/committer to KiyoshiGwapo on all 6 commits. Original history kept in the local branch `backup-before-rewrite`. Not force-pushed yet (waiting for the user's approval).
- 2026-12-10: **Security review done** (user request). No malicious code found; weaknesses listed in docs/SECURITY.md and TASKS.md.

- 2026-12-10: **No Docker deployment** (user asked for Docker, then chose "just add RUN-COMMANDS.txt"). The app is Electron (windows, display, IPC), so deployment is the Windows installer. Run/test/build/deploy steps are in `RUN-COMMANDS.txt` at the repo root.

## Docs status (2026-12-10)
Present: ARCHITECTURE, ATTRIBUTION, DATABASE (the skill's name is DATABASE_SETUP), INSTALLATION, MODULE_GUIDE, TROUBLESHOOTING, SECURITY, TASKS, MEMORY.
Missing from the standard set: PRD, PROJECT_STRUCTURE, RULES, DESIGN, DEVELOPMENT_GUIDE, and `CLAUDE.md` at the root. Not invented; they need the user's input.

## Glossary
- LAN pages: stage monitor and remote control served by the app on port 5588.

## Session log
- 2026-12-10: RUN-COMMANDS.txt added; history rewrite; security review; SECURITY/TASKS/MEMORY docs added.
