# Change log — Real Media Launcher

## 0.3.0 — 4 November 2026

- Fixed: Electron now receives each shortcut's saved `mode`; v0.2 previously ignored it and opened every HTTP(S) URL externally.
- Added **Inside launcher** mode using an isolated, sandboxed `WebContentsView` in the existing full-screen window. Existing launcher state and IndexedDB stay loaded.
- Added **External full-screen** mode using Windows Microsoft Edge documented kiosk/full-screen command arguments.
- Retained **External normal** mode, with backward-compatible handling for shortcuts saved as `new`; old `same` selections are now honoured.
- Set **Inside launcher** as the default when creating a new shortcut.
- Added **← Home** button and right-click website menu: Home, Launcher Settings, Exit. Global `Ctrl+Alt+H` still restores Home.
- Preserved existing PWA, media scanning, playlists, app icon layout, data storage schema and build workflow; service-worker cache upgraded to v3.
- Added six automated mode-routing and home/context-menu tests (Node `node:test` with Electron API mocks); `npm run check` includes these tests.

### Verification / limitations

- `npm run check` passes all six tests and syntax checks. The runtime tests are mocks; Windows + real Electron/streaming sites still require integration testing.
- This environment lacks installed Electron/electron-builder packages, so `.exe` artifacts cannot be built or verified here.
- Embedded-site DRM may not play; popup-based authentication can fail because new windows are intentionally suppressed.
- Edge kiosk operates in InPrivate mode and does not retain ordinary streaming sign-ins; its window closure is not reliably observable.
- Third-party Windows programs cannot universally be forced full-screen.

## 0.2.0 — 3 November 2026

- Preserved the existing PWA structure, browser storage schema, shortcut editor, playlist editor, import/export and media search.
- Redesigned the launcher into a Google TV–influenced rounded tile grid with discrete thumbnail spacing.
- Changed Search to an hourglass icon that toggles a search field; Add is now an icon-only + control.
- Added Electron main-process entry point with a context-isolated preload bridge (no Node access in renderer).
- Added Windows folder selection, file association launching, executable launching, process exit monitoring, home-screen restoration and global Home/Exit keyboard shortcuts.
- Added native local/UNC-compatible recursive media scanning, incremental timestamp checks, Windows idle pause/resume checkpoints, and completed full-scan deletion reconciliation.
- Added electron-builder configuration for NSIS setup and portable x64 EXE artifacts with `npm run build:windows`.
- Added a proper Windows ICO resource and portable user-data directory.
- Updated browser service-worker cache to v2.

### Verification / known limits

- JavaScript syntax checked successfully through `npm run check`.
- No Windows EXE was produced in the build environment because the Electron packages are not installed and the npm registry is unavailable offline.
- Native Windows behaviour needs end-to-end testing on a Windows PC.
- External streaming websites remain browser controlled; DRM and universal fullscreen/exit monitoring are not guaranteed.
- v0.1 browser/PWA data requires explicit JSON export/import into Electron because storage profiles differ.
