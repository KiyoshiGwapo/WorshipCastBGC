# Database

One SQLite file, `worshipcast.db`, in `%APPDATA%\WorshipCastBGC`. It is opened with
`better-sqlite3` in WAL mode with foreign keys on, synchronous `NORMAL` and a busy timeout, so
reads stay fast while the projector is running.

```
electron/database/
  connection.ts      open/close, pragmas, transaction + LIKE helpers
  migrations/        ordered, versioned schema changes
  repositories/      one class per table, the only place SQL is written
  seeds/             first-launch sample content and bundled Bible import (KJV + RVR)
  index.ts           DatabaseContext: the connection plus every repository
```

Repositories are the only code that touches SQL. Services own rules (validation, pagination,
side effects) and the IPC layer owns authorisation and payload validation.

## Schema

`schema_migrations` records every applied migration; SQLite's `user_version` mirrors the
latest id. Migrations run in order, each in its own transaction. A failure rolls that
migration back and stops startup, so the schema is never half-applied.

| Version | Migration | What it adds |
| --- | --- | --- |
| 001 | `initial-schema` | `songs`, `bible_verses`, `presentations`, `schedules`, `media_assets`, `themes`, `settings`, `stage_alerts` |
| 002 | `song-metadata` | `category`, `notes`, `song_key`, `tempo`, `theme_id`, `is_sample` |
| 003 | `media-metadata` | `file_name`, `mime_type`, `size_bytes`, `width`, `height`, `category`, `updated_at`; drops the absolute `file_path` |
| 004 | `bible-indexes` | `bible_translations` table, `(translation, book, chapter, verse)` unique index, book lookup index |
| 005 | `sample-flags` | `is_sample` on presentations and schedules |

### Tables

- **songs** — title, author, copyright, CCLI number, `slides_json` (song sections), default
  background, category, notes, key, tempo, theme, sample flag, timestamps.
- **bible_verses** — one row per verse: translation, book, chapter, verse, text, plus
  book position and testament for canonical ordering. Import upserts and replaces a whole
  translation atomically.
- **bible_translations** — id/name/licence/verse count/import time for every imported
  translation.
- **presentations** — title, description, `slides_json`.
- **schedules** — title, `service_date` (`YYYY-MM-DD`), `items_json` (ordered service items
  with their own ids, types and references).
- **media_assets** — display name, `file_name` **relative to the media folder**, type, MIME,
  size, dimensions, category, timestamps. Absolute paths are never stored, which is why the
  library survives moving the data folder or reinstalling.
- **themes** — name, `settings_json` (font, size, weight, colour, alignment, outline, shadow,
  line height, background image/video, transitions), `is_default`, `is_built_in`.
- **settings** — key/value with JSON values. Holds the network port and PIN, display ids,
  references toggle, and internal flags such as which seeds have run.
- **stage_alerts** — the message currently shown on the stage monitor (with optional expiry).

`slides_json`, `items_json` and `settings_json` are deliberately JSON: they are owned by one
record, never queried by field, and gain fields without a migration.

## Adding a migration

1. Create `electron/database/migrations/00X-description.ts` exporting a `Migration` with the
   next integer `id`, a `name` and an `up(db)` function.
2. Append it to the array in `migrations/index.ts` — never reorder or edit old entries.
3. Update the repositories and the relevant service.
4. Add a test in `tests/integration/database.test.ts` that exercises the new columns.

`up()` must only add or reshape data; it must never delete user content. If a rename is
needed, copy into new columns inside the same migration.

## Backup and restore

`electron/services/backup-service.ts`:

- **Create** — `wal_checkpoint(TRUNCATE)`, copy the database file, copy the entire media
  folder preserving subfolders, write `manifest.json` (kind, app version, schema version,
  sizes, media count, skipped media), then run the validator on the result. The live database
  is only read. Everything is written to a `.partial` folder that gets its real name only when
  it is complete. A media file that cannot be copied is listed as skipped, and the backup is
  then not called verified.
- **Automatic** — made when the app closes, only if data changed since the last backup. The
  newest five are kept; the other kinds are never deleted. Media is hard-linked instead of
  copied, so closing is fast and the links take no extra space.
- **Copy to USB drive** — writes a fresh backup straight to the chosen folder. Only a copy on
  another drive counts for the reminder, which shows after seven days
  (`backup.lastExternalCopy` in `settings`). It is refused while slides are live, because a
  large copy holds up the controls.
- **Validate** — reads the copy read-only, runs `PRAGMA integrity_check`, confirms the core
  tables exist and that the manifest matches, without touching the live data.
- **Restore** — validates first, refuses anything that fails, saves the current data as a
  "Before a restore" backup, then closes the connection, replaces the database and media
  folder, and restarts. If replacing fails, the previous files are put back. A restore of an
  invalid folder is a no-op.

Backups live in `%APPDATA%\WorshipCastBGC\backups\`, and each folder is self-contained:

| Folder name | Made |
| --- | --- |
| `worshipcast-backup-<timestamp>` | by the operator, or on the USB drive |
| `worshipcast-auto-<timestamp>` | when the app closed |
| `worshipcast-before-restore-<timestamp>` | before a restore |

To restore from a USB drive, close the app, copy the backup folder from the drive into
`backups\`, start the app and press **Restore** on the Backups page.

## Reading the database manually

Any SQLite tool can open the file while the app is closed:

```bash
sqlite3 "%APPDATA%\WorshipCastBGC\worshipcast.db" \
  "SELECT id, title, updated_at FROM songs ORDER BY updated_at DESC LIMIT 10;"
```

If the app is running, open it read-only to avoid competing for the write lock.
