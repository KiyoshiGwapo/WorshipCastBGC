# Installation

A one-page list of every run, test, build and deploy command is in `RUN-COMMANDS.txt` at the repository root.

Two audiences: the volunteer installing the app on the church laptop, and the developer
building the installer.

## Installing on the church laptop

1. Copy `WorshipCastBGC-Setup.exe` to the laptop (USB drive is fine — the laptop needs no
   internet).
2. Run it. Windows SmartScreen may warn about an unrecognised publisher because the build is
   not code-signed: choose **More info → Run anyway**. (Signing requires a paid certificate;
   see *Code signing* below.)
3. Keep the default install folder (`%LOCALAPPDATA%\Programs\WorshipCastBGC`) or choose one.
   The installer is per-user and does not need administrator rights; it offers to elevate if
   you pick a protected folder.
4. The app starts automatically after installation and creates its data folder.

Uninstalling removes the program but **keeps** `%APPDATA%\WorshipCastBGC` (database, media and
backups). Delete that folder by hand only when you intend to erase everything.

### First launch

- The bundled Bibles (KJV and RVR) are imported (a few seconds), built-in themes are installed, and a handful of
  sample songs, one presentation and one schedule are added so the workspace is not empty.
- Open **Settings → Network**, enable the LAN server, and note the address
  (`http://192.168.x.x:5588`) and the PIN. Change the PIN from the default `4821`.

### Projector and stage screens

- **Settings → Displays**: choose the output display for the projector and (optionally) the
  stage monitor. Without a second display the projector runs in a window you can drag to the
  TV, then press `F5` to go full screen.
- On Windows, use **Win+P → Extend** so the projector is a second desktop rather than a mirror.

### Environment notes

- The Windows firewall asks once whether to allow the app on private networks. Allow **private**
  networks so phones can reach `/stage` and `/remote`; public networks are not needed.
- The laptop must be on the same Wi-Fi/LAN as the phones. No internet is required.

## Building the installer

Requirements: Windows 10/11 x64, Node.js 20+, npm. Building on Linux or macOS is not
supported for this target because `better-sqlite3` and NSIS expect a Windows host.

```bash
npm ci
npm run build:win
```

That script:

1. `electron-builder install-app-deps` — rebuilds `better-sqlite3` against Electron's ABI so
   the packaged app can load it from `app.asar.unpacked`.
2. `npm run build` — typechecks all three TS projects, builds the renderer into `dist/` and
   compiles the main process into `out/`.
3. `electron-builder --win --config electron-builder.yml` — packages `out/`, `dist/`,
   `package.json` and production dependencies into `release/WorshipCastBGC-Setup.exe`.

The installer is unsigned, x64 only, and 40–60 MB depending on the Electron version.

After a Windows build, run `npm run rebuild:node` before using `npm test` again: the test
suite runs under Node's ABI, not Electron's. Packaging also overwrites
`node_modules/better-sqlite3/build/Release/better_sqlite3.node` with the **Windows** binary,
which shows up as `invalid ELF header`; `npm run rebuild:node` fixes it.

### Building from Linux or macOS

`electron-builder --win` gets as far as assembling `release/win-unpacked/app.asar` on Linux
(the correct files are packaged — `out/`, `dist/`, `package.json`, with
`better_sqlite3.node` unpacked), then stops with **“wine is required”** because setting the
exe metadata and building NSIS need Wine. Install Wine (`sudo apt install wine64`) or, more
simply, build on a Windows machine. The packaged tree is not a runnable installer on its own.

### What ships

`electron-builder.yml` includes only:

```
out/          compiled main process, preload, LAN assets copy
dist/         compiled renderer and its assets
package.json
```

Source, tests, `scripts/`, `docs/`, `public/` sources and source maps stay out. Native
Modules are unpacked from the asar archive:

```yaml
asarUnpack:
  - '**/node_modules/better-sqlite3/**'
```

### Icon

`build/icon.ico` is generated from `scripts/generate-icon.mjs` (a 16/32/48/256 px multi-size
ICO). Regenerate with:

```bash
node scripts/generate-icon.mjs
```

### Code signing

The build is unsigned, so SmartScreen shows a warning on first run. If the church obtains a
certificate, add to `electron-builder.yml`:

```yaml
win:
  certificateFile: build/certificate.pfx
  certificatePassword: ${env.CSC_KEY_PASSWORD}
```

and set `CSC_KEY_PASSWORD` in the environment for the build only. Never commit the
certificate or its password.

### Updating an installed copy

Install the new `WorshipCastBGC-Setup.exe` over the old version. Migrations run on first
start of the new version, in a transaction. The data folder, media library and backups are
untouched. There is no auto-update and no network check — updates are manual by design.

## Verifying a build

1. Install on a clean Windows machine (or a VM without Node.js).
2. Start the app: the dashboard must appear with sample songs and the KJV installed
   (Bible → search `John 3:16`).
3. Plug in a second display, choose it, press `F5`, load a song, advance with `→`.
4. Enable the LAN server, connect a phone, sign in with the PIN, control the output.
5. Restart the laptop, start the app again: the same songs, media and settings must still be
   there, and no duplicate samples must appear.
