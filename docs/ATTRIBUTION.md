# Attribution and licences

WorshipCastBGC is built on open-source software. This file records what is used, under which
licence, and the obligations that come with shipping it.

## Runtime libraries

| Package | Version | Licence | Used for |
| --- | --- | --- | --- |
| Electron | 45.8 | MIT | Desktop shell, windows, protocols |
| React / React DOM | 18.3 | MIT | Operator interface |
| React Router | 7.18 | MIT | Renderer routing |
| Zustand | 5.0 | MIT | UI state stores |
| better-sqlite3 | 13.2 | MIT | Local SQLite database |
| Express | 4.22 | MIT | LAN HTTP server |
| ws | 8.23 | MIT | LAN WebSocket server |
| Zod | 4.6 | MIT | IPC and WebSocket payload validation |
| qrcode | 1.5 | MIT | QR code for the LAN address |
| lucide-react | 0.468 | ISC | Icons |

## Build and test tooling

Vite 8, TypeScript 5.9, Tailwind CSS 3.4, PostCSS, ESLint 9, Prettier 3, Vitest 5.1,
electron-builder 26. All MIT/ISC/Apache-2.0 licensed; they are not
distributed inside the installer.

## Bundled scripture

`public/sample-data/bible/kjv.json` — **King James Version** (English), 66 books, 31,102 verses.

`public/sample-data/bible/rvr.json` — **Reina-Valera 1909** (Spanish), 66 books, 31,084 verses,
rebuilt from the public-domain `SpaRV` dataset in
[scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases).

> The Reina-Valera revision of 1909 is in the **public domain**. The app does not bundle the
> NVI/NIV, because those texts are copyrighted by Biblica and may not be redistributed.

> The King James Version of the Bible is in the **public domain** in most jurisdictions
> (first published 1611; Crown copyright expired). The dataset records
> `"license": "Public Domain"`.
>
> If you distribute this app in the United Kingdom, note that the KJV is subject to perpetual
> Crown copyright there under letters patent; the KJV text is printed in the UK under licence
> from Cambridge University Press. Ship the app without the bundled dataset
> (`public/sample-data`) or replace it with another translation if that applies to you.

Other translations imported by the operator are **not** bundled. Licences such as NVI, NIV,
ESV, NKJV and NLT restrict distribution and projection; the operator is responsible for
holding the appropriate licence (for example through CCLI or the publisher). The app does not
download or redistribute them.

### Importing a licensed NVI or NIV

**Bible → Import** opens a file picker and reads a JSON file from disk. Nothing is fetched
from the network. A licensed NVI file must be exported to JSON by the licence holder in one
of these shapes, with a `translation` code (`"NVI"`), a `name`, and a licence or copyright
string that is stored with the translation:

```json
{
  "translation": "NVI",
  "name": "Nueva Versión Internacional",
  "license": "Licensed to <church name> by Biblica",
  "books": [
    { "name": "Juan", "chapters": [{ "chapter": 1, "verses": [{ "verse": 1, "text": "…" }] }] }
  ]
}
```

- Book names may be English (`John`) or Spanish (`Juan`, `Génesis`, `Apocalipsis`); accents
  are ignored, and the books are stored in canonical order.
- The `books` array also accepts `"chapters": [["verse 1", "verse 2"]]`, and the whole file
  may be a plain array of books. In that case the code comes from the file name
  (`nvi.json` → `NVI`), so an import without a code never overwrites the bundled KJV.
- The licence string appears in the translation list, so it is clear what was loaded.
- Importing the same code again replaces that translation completely.

The NVI and NIV are not shipped and cannot be enabled from this repository. Do not commit a
licensed dataset to the repository or include it in an installer.

## Fonts

Three families ship **inside the application** as WOFF2 files (`src/assets/fonts/`), so the
projector renders identically on every machine with no internet connection and no font
installation step:

| Family | Files | Copyright | Licence |
| --- | --- | --- | --- |
| Inter | 400, 600, 700 | © 2016 The Inter Project Authors | SIL OFL 1.1 |
| Merriweather | 400, 700 | © 2016 The Merriweather Project Authors | SIL OFL 1.1 |
| Oswald | 700 | © 2016 The Oswald Project Authors | SIL OFL 1.1 |

Files come from the `@fontsource` distribution of the original projects. The full licence
notice is in `src/assets/fonts/LICENSE.txt`.

### SIL Open Font License 1.1 (summary)

The fonts may be used, studied, modified and redistributed freely, including bundled in an
application, provided that:

1. the font files are not sold by themselves;
2. any modified version does not use the reserved font names (Inter, Merriweather, Oswald)
   without permission — this app ships them unmodified;
3. this licence accompanies the font files.

The full text is available at <https://openfontlicense.org/> and applies to each family
individually. Text in the interface and slides can also be set to system fonts; nothing is
fetched from the network at runtime.

## Icons and artwork

`build/icon.ico`, `build/icon.png` and `src/assets/logo.svg` are generated by
`scripts/generate-icon.mjs` from arithmetic — a man kneeling in prayer in front of a golden
light, on an ocean tile. No third-party artwork is included. Interface icons come from lucide-react (ISC).

## Sample content

The sample songs, presentation and schedule created on first launch are original placeholder
content written for this project (`electron/database/seeds/sample-content.ts`). They are not
copies of copyrighted songs and are marked as samples so they can be deleted in one action.

## Your data

Everything the operator enters — songs, notes, schedules, media — stays on the church laptop in
`%APPDATA%\WorshipCastBGC`. The application makes no telemetry, analytics or licence-check
requests, and contains no crash-reporting SDK.

## Reporting an attribution problem

If you believe something in this repository is used without proper credit or permission, open
an issue describing the file and the licence concern. Such reports are treated as priority.

## Slide backgrounds

The pictures in `public/backgrounds/` are original and drawn by `scripts/generate-backgrounds.mjs`.
No third-party photo or artwork is used.
