# PRD — WorshipCastBGC

## 1. Purpose
Show songs, Bible passages, slides and media on the church projector from one laptop, without internet.

## 2. Users
- **Operator**: anyone who runs the laptop during a service. It must be easy for people who are not technical (user, 2026-12-23: "for all any users like user friendly").
- **Congregation**: sees only the projector.
- TODO (ask the user): the church's full name, how many operators there are, and when services are held.

## 3. What is built
| Module | Status |
| --- | --- |
| Dashboard with projector status, "What do you want to show?" tiles and next service | built |
| Songs with sections, search, import and export | built |
| Bible: KJV and Reina-Valera 1909 included, others can be imported | built |
| Presentations, with PowerPoint import (needs Microsoft PowerPoint on the laptop) | built |
| Media library (images and videos) | built |
| Service schedule, with a Next item button | built |
| Themes for projected slides | built |
| Projector output and live panel, with a chosen slide background and church logo | built |
| Stage monitor window | built |
| Backups and restore, automatic on closing, with a USB reminder | built |
| Phone remote and network stage page | built, off by default, not used by this church |

## 4. Goals still open
See the Open section of `docs/TASKS.md`.

## 5. Non-goals
- Cloud sync, accounts or any online service.
- Docker or a web version (2026-12-10).
- Automatic updates.
- A separate PIN for the stage page (user, 2026-12-23: phones are not used).

## 6. Success criteria
- A service runs from start to end with no internet.
- The operator can always see whether the congregation can see the slides.
- Installing a new version keeps all songs, media and settings.

## 7. Inputs
- `public/sample-data/bible/`: the bundled Bible texts (sources in `docs/ATTRIBUTION.md`).
- Songs, media and presentations that the operator adds.

## 8. Open questions
- TODO (ask the user): which other Bible translations are wanted, if any. Many need permission from the publisher.
- TODO (ask the user): does the church have a CCLI licence number to show with songs?
