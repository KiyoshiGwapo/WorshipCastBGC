# Troubleshooting

Start with the log file: `%APPDATA%\WorshipCastBGC\logs\worshipcast.log`. It records startup,
database migrations, LAN server start/stop, rejected PIN attempts and every uncaught error in
the main process.

**Settings → Open data folder** takes you straight to the folder.

---

## The app does not start

- A dialog says the database or data folder could not be opened.
  - Check that `%APPDATA%\WorshipCastBGC` exists and is writable. Antivirus "protected folder"
    rules and OneDrive redirection of `%APPDATA%` are the usual culprits.
  - Set `WC_DATA_DIR` to a simple local path (for example `C:\WorshipCastData`) to bypass a
    redirected profile.
- The app starts but shows an error page: the renderer could not load `index.html`. Reinstall;
  `dist/` was missing from the package.
- Nothing happens at all: check Task Manager for a second copy. The app is single-instance;
  starting it again focuses the running window instead.

## "Error launching app" or "Cannot find module" in development

The message "Unable to find Electron app" means `out/` was not built. `npm run dev` builds it. For
`npm start`, run `npm run build` first.

## "The database is locked" or the app freezes

The app is the only writer. This normally means:

- a second copy is running (close it),
- the database was opened read-write in an external SQLite tool while the app was running
  (close the tool),
- the file lives on a network drive. Keep the data folder local.

## The projector window is black or on the wrong screen

- Press `F5` to toggle output.
- **Settings → Projector output**: pick the output display explicitly. If no second display is
  detected, the projector opens in a window — drag it to the TV and press `F5`.
- Windows must be in **Extend** mode (Win+P), not Duplicate.
- If the projector shows the desktop after a cable reconnect, reopen it from the projector
  panel; it loads the current `LiveState` immediately.

## Scripture search finds nothing

- References are typed as `Book chapter:verse` (`John 3:16`, `1 John 4:8`, `John 3:16-18`).
  Capital letters do not matter. Common short forms (`Gen`, `Ex`) and Spanish book names work.
- Confirm the translation is installed: look at the translation list on the **Bible** page. The KJV and RVR ship with the app
  and are imported on first launch; if the import failed (for example a trimmed build without
  `public/sample-data/bible/kjv.json`), the log shows why. Import a JSON dataset from the same
  screen to recover.

## The NVI or NIV is not in the translation list

The NVI and NIV are copyrighted by Biblica, so the app does not include them and cannot
download them. Import the JSON export of the copy your church is licensed to use
(**Import** on the Bible page). See [ATTRIBUTION](ATTRIBUTION.md#importing-a-licensed-nvi-or-niv) for the
file shape. If the import reports that the file has no translation code, add
`"translation": "NVI"` to the file or name the file `nvi.json`.

## Phones cannot reach `/stage` or `/remote`

1. Is the LAN server enabled and running? It is off by default. **Settings → Remote control & stage monitor** shows the address and a QR
   code. `http://<ip>:5588/` on the laptop must load.
2. Same network? Phones on guest Wi-Fi or a different VLAN cannot reach the laptop. Many
   church routers isolate wireless clients from each other ("AP isolation") — disable it for
   the church SSID.
3. Windows firewall: allow the app on **private** networks. After a reinstall the rule may
   point at the old path; remove the stale rule or allow the app again.
4. Port in use: the server refuses to start and the settings screen shows the error. Choose
   another port (for example 5590) and reconnect.
5. VPN or a second network adapter can change the IP. The settings screen shows the current
   addresses; re-scan the QR code after switching networks.

## The remote says "Too many attempts"

Eight wrong PINs lock that device out for one minute. Wait, then enter the PIN from
**Settings → Remote control & stage monitor**. The PIN can be changed or regenerated there; regenerating signs every
device out.

If the operator forgets the PIN, open Settings on the laptop — no reinstall is needed.

## A phone shows the PIN screen again

Sessions are stored per browser tab for 12 hours. Closing the tab, private browsing, or
regenerating the PIN requires signing in again. So does turning **Require the PIN** on or off,
and **Reset settings**, which also creates a new PIN. Opening the remote in a tab that was a
stage monitor asks for the PIN too. This is intended.

Early versions used the PIN `4821`. It is publicly known, so the app replaces it with a random
one after the update; read the new PIN in **Settings → Remote control & stage monitor**.

## The stage monitor text is too large or cut off

The stage page fits lyrics to the panel automatically. If a single very long line still
overflows, shorten the line or lower **Lyric lines per slide** for that theme. Rotating the phone or
resizing the window re-fits the text.

## A PowerPoint file does not import

- Microsoft PowerPoint must be installed on the laptop. Open it once and close any message about signing in or updates.
- A file with a password cannot be imported. Save a copy without one in PowerPoint.
- Hidden slides are skipped. Animations and videos inside the slides do not play, because every slide becomes a picture.
- The slide pictures are in **Media**. Deleting one there removes it from the presentation. Deleting the presentation keeps the pictures.

## Media is missing in a presentation

The library stores file names, not full paths. If a file was deleted from
`%APPDATA%\WorshipCastBGC\media`, the slide falls back to the theme background. Re-import the
file through **Media**; presentations that referenced the same file name pick it up again.

## Imported songs do not appear

The importer accepts a JSON array of songs, `{ "songs": [...] }`, or objects with a `slides`
array. Entries without a title are skipped and logged. Check the log for
`rejected during import` lines.

## Restore refuses a backup

Restore validates first: the folder must contain `worshipcast.db` that passes SQLite's
integrity check, plus a readable `manifest.json`. A folder copied while the app was writing,
or truncated by a full USB drive, fails this check — use an older backup. Restoring an invalid
folder never touches the current data.

## Restoring from a USB drive

The Backups page lists only the backups on the laptop. Close the app, copy the backup folder
from the USB drive into `%APPDATA%\WorshipCastBGC\backups`, start the app and press **Restore**.
The data that was replaced stays on the page as "Before a restore".

## The projector turned itself off

If the projector window crashes, the app brings it back with the same slide. After three
crashes in a minute it stays off and says so. Press **Turn on projector** to try again, and
check the log for `The projector window crashed`.

## The installer is flagged by SmartScreen

The build is not code-signed. Choose **More info → Run anyway**, or sign the build (see
[Installation](INSTALLATION.md#code-signing)). Antivirus quarantine is reported in the
antivirus log, not in the app's log.

## Resetting to a clean state

Only when you intend to erase everything:

1. Close the app.
2. Rename `%APPDATA%\WorshipCastBGC` to `WorshipCastBGC.old` (keep it until you are sure).
3. Start the app: a fresh database is created and the samples/KJV are imported again.

To recover individual items instead, copy `worshipcast.db` and `media` out of the renamed
folder and restore them through **Backups**.

## Reporting a problem

Attach `logs\worshipcast.log` and describe what was on screen at the time. The log contains no
song text, no scripture and no personal data — only paths, timestamps and error messages.
