# Change log — Real Media Launcher

## Step 0.3.3 development — 4 November 2026

- Request: recover a forgotten castLabs password while preserving the remembered account.
- Files: `scripts/setup-drm.cjs` adds mutually exclusive `--reset-password` and `--confirm-reset` account options; the official EVS client handles email verification, private new-password prompts and reauthentication before signing. `README.md` explains recovery and cached usernames; `docs/DEV_LOG.md` records the request and evidence.
- Rationale: reset the existing account instead of creating duplicates or deleting cached account details.
- Verification: requested an official password-reset email successfully for the cached account without printing its username or tokens. The initial noninteractive CLI attempt required account-name confirmation and sent no request; providing the cached name internally allowed the request to succeed. `npm run check` passed syntax checks and 15 automated tests; `git diff --check` passed. Password confirmation and subsequent signing require the user and remain untested.
- Data: no local configuration was deleted or migrated. The reset code was requested; the password changes only after the user completes official confirmation. No password or email code was collected through chat.
- Rollback: restore the four changed source/documentation files from the previous Git checkpoint. This does not undo the emailed reset request or a password subsequently changed on castLabs. No new DOCX was generated; the Markdown log remains authoritative.

## Step 0.3.2 development — 4 November 2026

- Request: adjust setup to create a new castLabs account.
- Files: `scripts/setup-drm.cjs` now starts official EVS signup automatically when no saved account configuration exists; removed the login/signup selection prompt. Explicit `--signup` and `--login` options remain available, and subsequent runs retain saved-account reuse to avoid duplicate accounts. `README.md` and `docs/DEV_LOG.md` document the change.
- Rationale: the default first-run command should proceed directly to the required account details and email confirmation prompts.
- Verification: `npm run check` passed all syntax checks and 15 automated tests; `git diff --check` passed. Live signup and email confirmation were not performed because they require the user's private details in an interactive terminal.
- Data: no migrations or changes to stored accounts/application data. Account creation occurs only when the user completes the official signup prompts.
- Rollback: restore these four files from the prior Git checkpoint. No dependency reinstall or data deletion is needed. No new DOCX was produced; the Markdown development log remains authoritative.

## Step 0.3.1 development — 4 November 2026

- Request: automate castLabs DRM runtime installation and implementation, prompting only for required account information.
- Runtime: replaced stock Electron 37 with the reviewed ECS `v44.9.3+wvcus` release and updated its lockfile dependencies. Application version remains `0.3.0` pending a release. Added a root postinstall command because ECS requires explicit invocation of its binary installer.
- Files: `scripts/setup-drm.cjs` orchestrates prerequisites, isolated EVS 1.3.3 installation, ECS download, checks and terminal account prompts; `scripts/drm-tools.cjs` handles subprocesses, version validation and production signing; `scripts/after-sign.cjs` signs and verifies packaged Windows runtimes; `scripts/drm-smoke.cjs` tests a real Widevine/EME process with a separate profile.
- Files: `electron/drm.cjs` and `electron/main.cjs` wait for Widevine with a 30-second recovery deadline before browser creation. `package.json` and `package-lock.json` configure the fork, explicit runtime installer, setup/smoke commands, expanded checks, custom builder distribution and signing hook. `.gitignore` excludes local tooling and account tokens.
- Files: `tests/drm.test.cjs`, `tests/drm-signing.test.cjs` and `tests/launch.test.cjs` cover component readiness, failures/timeouts, startup ordering, signing failures and existing modes. `README.md` documents operation and constraints; `docs/DEV_LOG.md` records development evidence.
- Rationale: use the official ECS Component Updater and EVS production signing, with no player-script injection, browser impersonation or sandbox relaxation. Preserve all launcher modes and existing storage paths/schema.
- Verification: `npm run drm:setup -- --prepare-only` completed installation, all syntax checks, 15 passing automated tests and a real ECS smoke test. Smoke reported Electron 44.9.3, Widevine 4.10.3112.0 and EME capability for `com.widevine.alpha`. The first npm install encountered a transient Windows file lock; retry succeeded without deleting files or terminating processes.
- Verification: `npm run build:windows:dir` copied ECS, packaged the app and reached `afterSign`; the build correctly failed with a missing EVS account. The installed runtime's production-signature verification correctly rejected its development-only certificate. Neither action proves production signing or service playback. No EVS account was created or credentials supplied.
- Untested: signup/login, production signing and verification after authentication, completed installer/portable artifacts, service licenses/playback, actual Home/Exit during protected video, and audio channel capability. Automatic installation of missing Python/Git was not exercised because both were present.
- Data: no application data or schema migrations. Tokens/cache live in ignored `.drm-tools/evs`; smoke uses a separate profile. Launching the newer Chromium against the real profile may upgrade internal browser files, so back up before launching.
- Rollback: while the app is closed, restore the pre-change tracked files from the main-branch checkpoint and run `npm ci`. Keep user data and private EVS files. Use a pre-upgrade profile backup when reverting Chromium after a real launch. No commits were created automatically.
- Development log: the required managed document dependency loader/rendering runtime is unavailable in this editor session. `docs/DEV_LOG.md` is the authoritative export source; no new DOCX was produced.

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
