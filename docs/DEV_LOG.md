# Real Media Launcher development log

## 4 November 2026 — Step 0.3.3 password recovery

Request: recover a forgotten password for the remembered EVS account. Started from a clean working tree. Inspection of the installed official EVS client confirmed that account details are cached in its configuration, while password reset uses email confirmation and secret new-password prompts. No private configuration values were printed.

Added `--reset-password` and `--confirm-reset` to `scripts/setup-drm.cjs`, preserving existing signup/login behavior and rejecting conflicting account options. The first option sends a code and continues confirmation; the second completes a previously requested reset without sending another code. Both use the official terminal client and continue signing after successful reauthentication. Updated `README.md`, `CHANGELOG.md` and this log.

An official reset email request succeeded using the cached account name internally. An earlier noninteractive CLI attempt failed before making the request because the CLI required account-name confirmation. No existing account configuration was deleted and no password was changed by the agent. The user must run `npm run drm:setup -- --confirm-reset` in their terminal and enter a new password and emailed code privately.

Verification: `npm run check` passed syntax checks and all 15 automated tests; `git diff --check` passed. Live reset confirmation, token refresh and subsequent production signing remain untested. Rollback restores these four files from the prior checkpoint and cannot undo external account actions. No migrations, automatic commits or new DOCX output occurred; this Markdown file remains the authoritative export source.

## 4 November 2026 — Step 0.3.2 default account signup

Request: adjust the script to create a new castLabs account. From a clean working tree on `feature/castlabs-drm-setup`, changed `scripts/setup-drm.cjs` so first use automatically invokes the official EVS signup command without a login/signup selection prompt. Existing saved accounts are reused on subsequent default runs. `--signup` explicitly starts signup and `--login` explicitly authenticates an existing account. Updated `README.md`, `CHANGELOG.md` and this log.

Run `npm run drm:setup` for first-time signup, or `npm run drm:setup -- --signup` to explicitly request a new account. Required account details, password and email confirmation code are entered directly into the official terminal prompts. Account creation is not completed merely by changing the script.

Verification: `npm run check` passed syntax checks and all 15 automated tests. `git diff --check` passed. Live signup and email confirmation remain untested because private account input is required. No application data or saved account configuration was changed. Rollback consists of restoring the four changed files from the prior Git checkpoint; no dependency or data migration is involved. No commit was made automatically. DOCX generation remains unavailable under the required managed document workflow; this log remains the authoritative export source.

## 4 November 2026 — Step 0.3.1 castLabs DRM setup

The user requested an automatic installation and integration script based on castLabs' Electron repository and integration instructions, leaving only account signup/login input to the user. Development occurred on `feature/castlabs-drm-setup`, starting from a clean Git status. No commit was made.

### Implementation

The runtime is pinned to ECS `v44.9.3+wvcus`, selected from the official stable release list and supported 44.x series. The setup command installs EVS 1.3.3 in a local virtual environment, installs/downloads ECS, runs checks and a real EME smoke test, and delegates signup/login and email confirmation to the official EVS terminal client. Missing Python/Git installation is attempted with Windows Package Manager. Existing tokens are reused; no password arguments or password logging are added by the wrapper.

Startup waits for the official Widevine component before creating browser surfaces. An updater error or 30-second deadline opens Home with a diagnostic. Existing website modes, player isolation, shortcuts and storage schemas remain unchanged. Windows packaging uses the installed ECS distribution and production streaming VMP signing/verification after executable editing and code signing. Signing errors stop the build before final artifacts are generated.

Touched files: `.gitignore`, `package.json`, `package-lock.json`, `electron/main.cjs`, `electron/drm.cjs`, `scripts/setup-drm.cjs`, `scripts/drm-tools.cjs`, `scripts/after-sign.cjs`, `scripts/drm-smoke.cjs`, `tests/launch.test.cjs`, `tests/drm.test.cjs`, `tests/drm-signing.test.cjs`, `README.md`, `CHANGELOG.md` and this log. No renderer UI, branding, library scanning logic or media records changed.

### Evidence

`npm run drm:setup -- --prepare-only` completed successfully. All syntax checks and 15 automated tests passed. A hidden real Windows ECS process installed Widevine and accepted a `com.widevine.alpha` capability request. Output: Electron 44.9.3, Widevine 4.10.3112.0, playbackVerified false. The smoke profile is isolated under `.drm-tools/smoke-profile`.

`npm run build:windows:dir` used the installed fork, produced an unpacked intermediate and reached the EVS signing hook. It failed as intended with `NonInteractiveError` because no account name/token was available. Production verification of the installed runtime reported that its existing certificate was valid for development only. These results validate rejection of an unauthenticated production build; they do not validate successful production signing. The first dependency replacement encountered EBUSY on an Electron file; retry succeeded without file deletion or process termination.

No account was created and no credentials were requested through chat. Signup/login, production signing after authentication, completed installers, playback/licenses, service acceptance and audio capabilities remain untested. Missing-prerequisite installation was not needed or exercised.

### Remaining user action

Run `npm run drm:setup` in the VS Code terminal and select login or signup. Enter credentials only into the official EVS prompts. After verification succeeds, start with `npm start` or package with `npm run build:windows`. Use an Inside launcher shortcut to the castLabs VMP Lab, select the UAT backend and Load Content, and record VMP status and playback. Test Netflix separately; EME support and a VMP signature do not guarantee service acceptance.

### Data and rollback

No application data was migrated or reset. EVS account configuration and cache remain in ignored `.drm-tools/evs`, outside packaged app files. Before first real app launch, back up the existing Electron profile with the app closed; Chromium may update browser-internal profile formats. To roll back, restore the pre-change tracked files from Git and run `npm ci`. Preserve user data and EVS configuration; restore a copy of the pre-upgrade profile when testing an older runtime after a real launch.

### Documentation export

The managed document dependency loader and rendering runtime required by the document skill are unavailable in this editor session. This Markdown log is the authoritative source for a future DOCX export. No new DOCX was generated or visually verified.

### Sources

- Runtime installation and startup: https://github.com/castlabs/electron-releases
- Supported series: https://github.com/castlabs/electron-releases/wiki
- EVS accounts and signing order: https://github.com/castlabs/electron-releases/wiki/EVS
- Development signing and electron-builder: https://github.com/castlabs/electron-releases/wiki/FAQ
- Components API: https://github.com/castlabs/electron-releases/blob/master/docs/api/components.md
- Reproducible VMP/playback check: https://castlabs.github.io/wv-vmp-lab/
