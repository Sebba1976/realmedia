# Real Media Launcher v0.3.0

An installable Windows media home screen, with the existing browser/PWA mode preserved.

## Automatic castLabs DRM setup

The desktop runtime now uses castLabs Electron for Content Security (ECS), pinned to `v44.9.3+wvcus`, with EVS client `1.3.3`. It installs Widevine through the official Component Updater; the CDM is not bundled. Windows x64 and x64 Node.js 22.12 or newer are required. Internet access is required for downloads, component installation and EVS signing.

Close the launcher, then run this in the VS Code terminal:

```powershell
npm run drm:setup
```

The script installs an isolated Python EVS client, installs the pinned ECS runtime, runs syntax and automated checks, and checks real Widevine EME capability in a hidden window using a separate test profile. Installations run without additional windows. If Python or Git is missing, it attempts installation with Windows Package Manager; managed PCs may require administrator assistance if policy blocks installation.

On first use, setup automatically starts creating a new castLabs EVS account. The official EVS client requests the required account details, password and email confirmation code directly in your terminal. **Do not send passwords in chat.** Saved accounts are reused on later runs to avoid duplicate signup. Use `--login` if you already have an account, or `--signup` to explicitly start signup even when local account configuration exists:

```powershell
npm run drm:setup -- --signup
npm run drm:setup -- --login
```

If you have forgotten your password, run `npm run drm:setup -- --reset-password`. The official client sends a reset code to your registered email, then prompts privately for a new password, password confirmation and the email code. The old password is not required. If a reset code has already been requested, use `npm run drm:setup -- --confirm-reset` to finish without sending another code. Successful confirmation refreshes login tokens and setup continues to runtime signing. The remembered username comes from the local EVS configuration, not a hard-coded script value; keep that configuration to recover the existing account.

After authentication the script production-signs the development runtime and verifies its signature. It does not force new signatures when EVS considers the existing signature valid. For installation and checks without account interaction, use `npm run drm:setup -- --prepare-only`; that mode does not complete production signing. If setup is interrupted, rerun it. For a file-lock error, close the launcher and retry. Account confirmation or reset problems can be resolved using the official EVS account client in `.drm-tools/venv/Scripts/python.exe` and the EVS guide linked below; avoid creating duplicate accounts.

EVS stores account information and authorization tokens in `.drm-tools/evs/`, excluded from Git and packaged application files. The wrapper does not collect or record passwords. Treat the EVS configuration and cache as private files. Application data, existing streaming sessions and local library records use their existing locations. The smoke test uses `.drm-tools/smoke-profile/` and does not open the real launcher profile.

After setup:

```powershell
npm start
npm run build:windows
```

Both Windows build commands use the installed ECS distribution and run production VMP signing and verification after executable resource editing and Windows code signing, before generating deliverables. If authentication or VMP signing fails, the build fails; an unpacked intermediate may remain in `dist/`, but it is not a verified release. Run setup again to authenticate, then rebuild. VMP signing is separate from an Authenticode certificate; this change does not provide Windows publisher signing. Do not disable `signAndEditExecutable` or override the `afterSign` hook in DRM builds, because that would bypass the signing stage.

At startup the app waits up to 30 seconds for Widevine before opening browser surfaces. If installation fails or times out, Home opens with a diagnostic and external launch modes remain available. A later restart retries component readiness. Stock Electron remains compatible with the startup helper, but lacks this DRM capability.

### Playback verification

`npm run drm:smoke` checks a real ECS process, installed Widevine version and `com.widevine.alpha` EME capability. It does **not** request a DRM license or prove playback. For a reproducible VMP/playback test, open `https://castlabs.github.io/wv-vmp-lab/` using an **Inside launcher** shortcut, keep the UAT backend selected, choose **Load Content**, and inspect its VMP log. Record the reported VMP status and whether video/audio play. Then separately test the desired streaming service, Home (`Ctrl+Alt+H`) and Exit (`Ctrl+Alt+X`).

Widevine capability and VMP signing do not guarantee Netflix or another service will accept this client, resolve M7701-1003, allow its authentication flow, or provide any particular resolution or audio format. External normal mode remains the fallback for service restrictions. No service player scripts, user-agent strings, sandbox settings or DRM checks are modified.

Sources: [castLabs runtime integration](https://github.com/castlabs/electron-releases), [components API](https://github.com/castlabs/electron-releases/blob/master/docs/api/components.md), [EVS account and signing guide](https://github.com/castlabs/electron-releases/wiki/EVS), [development signing and packaging FAQ](https://github.com/castlabs/electron-releases/wiki/FAQ).

### Rollback

This work is on `feature/castlabs-drm-setup`; no commit is made automatically. Before opening the launcher with the newer Chromium runtime, back up its existing Electron user-data directory while the app is closed (or `RealMediaLauncherData` for portable use). Chromium may upgrade internal profile files even though the application's IndexedDB schema is unchanged. To return to the previous runtime, restore the pre-change tracked files from your Git checkpoint, then run `npm ci`. Preserve your application data and private `.drm-tools` account folder. If the new runtime has opened your real profile, use a copy of the pre-upgrade backup when testing an older runtime.

## Build Windows setup + portable executables

Prerequisites: Windows 10/11 x64, Node.js LTS, npm, Internet access for initial dependency download.

1. Extract the project ZIP to an ordinary writable folder.
2. Open that folder in VS Code.
3. Open Terminal > New Terminal, then run:

   ```powershell
   npm run drm:setup
   npm run check
   npm start              # Run/test the native desktop application
   npm run build:windows
   ```

4. Look in `dist/` for:
   - `Real-Media-Launcher-Setup-0.3.0.exe`
   - `Real-Media-Launcher-Portable-0.3.0.exe`

Use `npm start` to test the native app before packaging. Windows builds are **not bundled** in the project ZIP; they are generated by the build command.

## Windows features

- Native, full-screen Electron home screen; shortcut tiles remain editable.
- Three working website launch modes: **Inside launcher** (default), **External full-screen (Edge kiosk)**, and **External normal**. Existing shortcut records retain their saved mode.
- **Inside launcher** uses a sandboxed WebContentsView inside the current Electron window, keeping the home screen and its storage loaded; no separate browser window is created. The launcher header contains a **← Home** button and right-click on the website opens Home / Settings / Exit.
- **External full-screen** uses Windows Microsoft Edge kiosk signage mode. **Edge kiosk is InPrivate**, so sign-ins generally do not persist and some streaming services or browser extensions may not work. The launcher cannot reliably detect that external Edge closes.
- **External normal** uses the default browser, as in earlier releases.
- The Windows Electron application starts fullscreen; this does not give it control over another program's own fullscreen behaviour. DRM websites may reject embedding or lack playback capability in Electron. For those sites, use one of the external modes.
- Folder picker accepts local directories and accessible network drive locations. UNC paths may be used when accessible through Windows' directory picker.
- Timestamp-based incremental index: only modified or newly discovered files are updated; directory traversal is still required to find changes.
- Idle background scan: checks Windows' system idle time (45 seconds), pauses when the user resumes using the PC, stores a pathname checkpoint, and resumes later. Scans are performed while the app process runs, not after it exits.
- Full rescan (menu) reconciles deletions and renamed files when completed. Full scans also preserve checkpointed progress.
- IndexedDB stores the playlists, shortcuts, library metadata, and folder locations; native scanner progress is stored in Electron's app data folder. The portable edition uses a sibling `RealMediaLauncherData` directory where writable.
- External applications: enter an absolute `.exe` path or registered URI handler. A directly launched executable is monitored, and the home screen is re-focused when that process exits, subject to Windows focus rules.
- External applications and registered URI schemes still launch through Windows and cannot be universally forced fullscreen. The directly launched .exe process is monitored; website launches in Edge/the default browser cannot be reliably monitored.
- The embedded website view is sandboxed with no Electron native bridge, while the launcher continues to run beneath it.
- Global shortcuts: `Ctrl+Alt+H` for Home and `Ctrl+Alt+X` for Exit (unless unavailable due to a shortcut collision). Right-click opens the settings menu.
- Native media files are opened with Windows' default registered player, which allows more codecs than the embedded browser player.

## PWA-only usage

For browser use, serve the project folder over localhost or HTTPS (e.g. `python -m http.server 8765`), open it in Edge/Chrome and choose Install app. The PWA remains limited by browser folder permissions, foreground execution, and external process control.

## Updates and migration

The application retains the same IndexedDB database name and schema as v0.1 for existing PWA data in the same browser origin. Note that the new Electron instance has a separate storage origin/profile and will not automatically import browser PWA data. Use **Export settings & library index** in the old PWA and **Import** in Electron, then re-add folder permissions/paths as needed.

For installed Electron upgrades, the application retains its userData path and database. Portable mode retains data beside the EXE; keep `RealMediaLauncherData` when moving/updating portable copies.

## Development status

The DRM setup update passes JavaScript syntax checks and 15 automated tests covering launch modes, startup readiness/failure and signing boundaries. A real Windows ECS process installed Widevine 4.10.3112.0 and accepted a Widevine EME capability request. Windows directory packaging reached the production-signing hook and failed as expected without EVS authentication. Production signatures, completed installers, license acquisition, service playback and audio formats remain unverified. Antivirus and SmartScreen may warn about unsigned executables. This is a development build without a Windows publisher certificate.

## Shortcut launch-mode quick test (v0.3)

1. Open `npm start`, add a shortcut for `https://example.org` and leave **Inside launcher** selected.
2. Select the tile. The site should open below the header in the existing, fullscreen Electron window with **← Home** visible.
3. Select **Home** (or `Ctrl+Alt+H`), edit the tile and choose **External normal**. Verify the default browser opens.
4. Change to **External full-screen** and verify Microsoft Edge opens in kiosk mode. Exit the Edge window using `Alt+F4` as permitted by Windows policies.
5. Confirm right-click inside an embedded page shows launcher Home / Settings / Exit.
6. Verify existing playlists, folders and preferences remain. For DRM sites such as Netflix, a separate streaming playback check is required.

**Upgrading:** This release does not delete or reset the Electron app's userData or IndexedDB database. Keep the `RealMediaLauncherData` folder alongside a portable edition when replacing the EXE. The app's origin and database name are unchanged from v0.2.
