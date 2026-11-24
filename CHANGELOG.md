## 0.14.7 — 24 November 2026 — Media folders and independent cursor inactivity

- Request: an in-app screen for adding/removing media folders, with no Explorer window for removal; hide the video cursor after three seconds without movement.
- app.js/index.html/style.css add Menu → Media folders, listing source paths/counts, Add and inline Remove/Cancel confirmation. Add alone uses the picker. Removing a source cleans its index and references atomically via library-index.js, stops its active in-app media, prunes the queue/artwork work and preserves unrelated media/preferences. Folder operations guard concurrent scans. Late background metadata updates cannot recreate disconnected files.
- New cursor-idle.js separates the three-second movement timer from five-second controls. Overlay/browser CSS hides cursors on descendants, including buttons. The video overlay refreshes Chromium's cursor at the same validated pointer coordinates after hiding, clearing a retained Windows hand cursor without moving the physical mouse or resetting menus. main/preload IPC is scoped to the visible focused overlay. Native mpv uses cursor-autohide=3000. No global/system cursor changes.
- Files: app.js/index.html/style.css/library-index.js; cursor-idle.js, player-ui.js, electron/main.cjs/native-player.cjs/player-overlay.cjs/player-overlay-preload.cjs/player-overlay-ui.js/player-overlay.html/player-overlay.css; new tests/cursor-idle.test.cjs/media-folders-smoke.cjs and updated overlay-photo smoke; package/lock/app/index/README/sw version/cache/assets/check markers; README, docs/DEV_LOG.md and TEST_REPORT_v0.14.7.txt. Version advanced once 0.14.6 → 0.14.7 via version:next. Both CMD scripts unchanged; older staged/untracked/AGENTS.md work preserved and no commit.
- Verification: 83 automated tests, in-app folder manager smoke and actual Windows cursor/video smoke passed; three-second physical cursor hide over a button with five-second controls still visible, cursor restoration, no picker on removal, untouched source file, cancellation/scan guard/empty source removal, atomic references, persistence and no late resurrection. Unpacked Windows build completed. Physical touch, other display/DPI/GPU/Windows variations and installed deployment remain manual checks.
- Data/rollback: no schema/dependency/credential change. Explicit source removal deletes only its launcher index/custom indexed metadata and references; disk media stays intact. Existing unrelated settings and sources remain. Re-add/rescan a removed source or import a pre-removal library backup to restore indexed custom metadata. Roll back only this iteration's reviewed code/assets/tests/docs/version hunks, preserving older work/data; no DOCX produced, Markdown log authoritative.

## 0.14.6 — 22 November 2026 — Video cursor hiding and remote mirroring

- Request: hide the cursor when video controls fade; use remote arrows to select files; add a tappable screen mirror with two-finger scrolling.
- Video: player-overlay.cjs/UI/CSS retain a transparent cursor/input surface while bottom buttons are hidden, with cursor:none only over video. It hides on launcher blur/minimise and restores on focus. Local owned-video presses retain launcher focus; no global cursor/taskbar state is modified. Browser video has matching scoped cursor CSS.
- Navigation: remote-renderer.js adds highlighted spatial card selection, aligned grid movement and scrolling; main.cjs routes arrows to library navigation when video is hidden. Modal navigation and visible-video seek/volume behaviour remain.
- Mirror: new electron/remote-screen.cjs and remote/mirror.js, remote HTML/CSS/worker changes, authenticated no-store JPEG endpoint and bounded frame/coordinate actions. Captures are on demand, memory-only, shared/coalesced at a 500ms minimum refresh interval, capped at 1280px. Taps reject expired/app-mismatched frames; two-finger input scrolls at its image position without a tap. Closing/backgrounding aborts fetching. Native launched-app describe/input uses its existing validated window identity and serialized helper requests; covered-window clicks are denied. No DRM changes or remote audio/video streaming introduced.
- Files: electron/main.cjs/remote-server.cjs/remote-screen.cjs/launch-session.cjs/launch-session.ps1/native-player.cjs/player-overlay.cjs/player-overlay-ui.js/player-overlay.css; remote-renderer.js, remote/index.html/remote.js/mirror.js/remote.css/sw.js, style.css; tests/remote-screen.test.cjs/remote-navigation-smoke.cjs and existing auth/helper/native smoke updates; version markers/check command in package/lock/app/index/README/sw; README, docs/DEV_LOG.md and TEST_REPORT_v0.14.6.txt. Both CMD scripts unchanged. Prior staged work and AGENTS.md edits preserved; no commit.
- Verification: 82 tests passed; paired launcher/remote mirror-navigation, existing phone/tablet PWA/discovery, real native cursor/focus/playback/photo and tracked Windows app tap/scroll/close smokes passed; unpacked x64 build completed. Physical touch hardware, protected service previews, additional display/DPI/Windows/GPU variations and installed deployment remain untested.
- Data/rollback: no database schema, PIN/token/credential, source media or dependency changes. Remote shell cache advances; paired tokens remain on their existing origin. Reverse only this step's reviewed code/UI/test/doc/version hunks and new modules/report, preserving earlier work and user data; reload the remote to restore its shell. Markdown log remains authoritative; no DOCX generated.

## 0.14.5 — 22 November 2026 — Bottom-only working controls and subtitle defaults

- Request: remove the old video menu and centre controls, fix play/pause, show a crossed-out speaker when muted, and provide a subtitles-default-off setting.
- Cause/fix: real Windows down/up input reproduced lost pause clicks because telemetry replaced the pressed SVG before click dispatch. electron/player-overlay-ui.js now redraws icons only when their state changes, with accessible play/pause/mute labels. Removed centre controls/styles. electron/native-player.cjs publishes observed mute state and applies the optional subtitle policy per file.
- player-ui.js/style.css hide the old bar for the entire native video session, hide covered launcher content while video is shown, and retain a compact Return to video/Stop control during library/settings browsing. Music controls remain. Added saved subtitlesOff preference in Playback quality & buffering, preserving automatic selection by default; manual subtitle selection still works. Browser playback honours the start-off preference and updates mute feedback.
- Files: modules/styles/HTML above; tests/music-player.test.cjs and tests/overlay-photo-smoke.cjs; package/lock/app/index/README/sw markers advanced once with version:next to 0.14.5; README, docs/DEV_LOG.md and TEST_REPORT_v0.14.5.txt. Both CMD scripts retained unchanged. Prior staged/untracked work and AGENTS.md edits preserved; no commit.
- Verification: npm run check passed 81 tests. Extended fullscreen overlay/photo smoke reproduced the old failure and passed actual native pause/resume/mute/unmute clicks, bottom-only UI, no legacy bar during playback/settings, compact return, subtitle start-off/manual override/next-file reset/restart persistence, taskbar foreground checks, remote suppression and photo regressions. Player/music queue and desktop smokes passed. Windows x64 unpacked packaging passed. Physical touch, additional display/DPI/Windows/GPU combinations and final installer deployment remain untested.
- Data/rollback: additive playerSettings.subtitlesOff boolean (default false), no schema/media/credential/dependency changes. Roll back only this iteration's reviewed hunks/new report/version markers; preserve earlier work and user media/settings. The old app can ignore the new preference. No DOCX renderer available; Markdown remains authoritative.

## 0.14.4 — 22 November 2026 — Transparent controls, focus-safe video taps and photo albums

- Request: include the supplied editable TMDB default, stop video taps leaving the taskbar visible, replace the solid playback strip with simple transparent controls, and add an image viewer with hover/touch arrows and photo albums.
- Added ignored local-config/tmdb.json default plus packaged resources/defaults configuration. app.js applies it once only when no key exists; custom/cleared keys remain editable/preserved. Exports omit keys and imports preserve an existing key when the export has none. Key value is excluded from Git/logs/documentation.
- Added electron/player-overlay.cjs, HTML/CSS/UI/preload: transparent shaped input surface, white icons, centre +/-10s/pause and bottom timeline/volume/queue/tracks/settings. Native video stays full-size. Non-activating video/overlay windows plus mpv pointer passthrough retain the fullscreen launcher as foreground. Existing idle hiding, local reveal and remote suppression remain. Native teardown now removes callbacks before process shutdown.
- Added photo-ui.js and electron/photo-source.cjs for scoped original-image URLs, fitted full-screen viewing, next/previous/keyboard/touch/hover controls and persistent multi-album membership. Albums integrate with JSON backup/import, search/sorting, stale-reference cleanup and remote/Home navigation. Source files remain untouched.
- Files: modules/assets above; app.js, main/preload/native-player, player-ui.js, style.css/index/sw, remote-renderer.js/library-index.js; package/lock/version markers 0.14.4 and extra resources/checks; .gitignore/local-config documentation; new photos-overlay and overlay-photo tests, desktop/player/surface/backup test updates; README, TEST_REPORT_v0.14.4.txt and docs/DEV_LOG.md. Both CMD scripts remain unchanged.
- Verification: 80 tests; integrated fullscreen overlay/photo smoke; existing native/player/desktop regressions; TMDB configuration HTTP 200; unpacked x64 build. Native tap foreground and actual bottom video pixels were checked. Physical touch, additional GPUs/displays/DPI/taskbar settings, uncommon image formats and installed deployment remain untested.
- Data/rollback: additive default-applied marker and photoAlbums preferences, schema stays 1; no library-media/credential reset or runtime/dependency changes. No commit. Reverse only this step's reviewed changes/new files and version markers; preserve private config, source files, user settings and older dirty work. Markdown log remains authoritative; no DOCX generated.

## 0.14.3 — 22 November 2026 — Borderless video edges

- Request: remove the outline around video playback. electron/native-player.cjs disables the native thick frame, shadow and rounded corners; electron/video-host.ps1 suppresses the Windows 11 DWM border and reapplies the preference if window activation changes it. Only the dedicated video host is affected.
- Updated package/lock/app/index/README/cache version markers via version:next once; documented here and in docs/DEV_LOG.md. Both CMD scripts remain unchanged. Existing staged/untracked work was preserved; no commit.
- Verification: 78 tests passed; native AV1/Opus surface smoke passed, and its screenshot showed square video edges without the outline. The smoke uses a fixed out-of-window cursor sample so unrelated physical cursor movement cannot reset its idle timer. Other Windows/GPU combinations and an installer rebuild were not tested for this styling-only iteration.
- Data/rollback: no data, schema, dependencies, codec or playback-setting changes. Reverse only this step's native-window/DWM styling, test cursor isolation, documentation and version markers; preserve previous work and user data. Markdown log remains authoritative; no DOCX produced.

## 0.14.2 — 22 November 2026 — Visible video and timed playback controls

- Request: fix black video while audio plays, slide the bottom bar down after five seconds, restore it with local pointer/touch, and keep it hidden during remote control.
- Native window inspection identified Electron's Intermediate D3D child covering mpv. electron/native-player.cjs now uses BaseWindow plus new video-host.ps1 to suppress only that host's unused compositor child and maintain the embedded video order. The helper also reports presses only over the visible player; no input is consumed/recorded. The GUI mpv process is started with its window visible.
- Added electron/player-controls.cjs visibility policy; player-ui.js/style.css animate hiding and make off-screen controls inert. Native video expands after the animation. Bottom-edge movement/local touch resets the five-second timer; remote commands hide it and playback telemetry cannot reveal it. Main/preload route remote/local intent. New PS1 is unpacked for packaged execution.
- Verification: 78 tests; tests/video-surface-smoke.cjs confirms actual AV1/6-channel Opus desktop pixels, five-second hide/full-height resize, remote suppression and native click reveal. Updated tests/player-smoke.cjs confirms renderer visibility/inert state; shared playback and desktop regressions passed. Unpacked x64 packaging passed. Physical touch, supplied movie file, other GPUs/drivers and final installer deployment remain untested.
- Files: electron/native-player.cjs/main.cjs/preload.cjs, new video-host.ps1/player-controls.cjs, player-ui.js/style.css, new tests/player-controls.test.cjs/video-surface-smoke.cjs and updated player-smoke.cjs; version markers in package/lock/app/index/README/sw; README, TEST_REPORT_v0.14.2.txt and docs/DEV_LOG.md. Both CMD scripts remain unchanged because their workflow already packages the new files.
- Data/rollback: no library, queue format, credentials, codec/runtime, dependency or saved audio/buffer setting changes. Prior dirty/staged work remains intact; no commit. Reverse only this step's reviewed hunks/new files and version markers, preserving older work/data. Markdown log remains authoritative while the DOCX renderer is unavailable.

## 0.14.1 — 21 November 2026 — Per-change iteration numbering

- Request: advance the displayed app number with each change, carrying the last digit after nine (0.13.9 → 0.14.0). Current iteration advances from 0.14.0 to 0.14.1 without downgrading previous work.
- Added scripts/bump-version.cjs and npm run version:next to synchronise package/lock versions, APP_VERSION, index.html's visible label, README heading and service-worker cache. AGENTS.md records the ongoing rule; README explains use. Repeated tests/builds do not increment the version. Both CMD entry points remain unchanged and installer names inherit the package version.
- Verification: npm run check passed 76 tests including rollover examples and existing label consistency. Updated tests/home-layout.test.cjs to accept the numbering rule and added tests/version.test.cjs. Installer packaging was not rerun for this version-only change.
- Data/rollback: no schema, runtime, dependencies or stored-data changes. Existing staged/untracked work is preserved. Roll back only this step's version markers/script/instruction/test/documentation changes; avoid resetting entire files over previous work. docs/DEV_LOG.md remains authoritative; no DOCX generated.

## 0.14.0 — 21 November 2026 — Music library, native player and safe index reconciliation

- Request: remove disappeared indexed paths, group music by artist with albums/genres/playlists and metadata choices, and add responsive in-app music/video playback, queues/shuffle, full bottom controls, buffering and surround-capable audio.
- Added library-index.js for atomic stale-record/reference cleanup after successful complete scans; all native scans now collect resumable membership, and old incomplete manifests restart safely. Browser scans also reconcile completed membership. Errors/offline roots/pauses do not prune. No source media are deleted.
- Added music-utils.js/music-ui.js for artists/albums/genres, manual catalogue/tag edits, filtered search/play/shuffle and recording choices; electron/music-reference.cjs provides cached, queued MusicBrainz candidates with shared request throttling. Embedded genre/disc/track/channel metadata and a one-time old-record tag refresh were integrated into app.js/main.cjs.
- Added player-ui.js and electron/native-player.cjs for a shared queue and fixed control bar, embedded native video, isolated decoder process, seek/pause/volume/tracks, configurable bounded packet caching, speaker layout/passthrough choices and separate source/output telemetry. Internal Home stops playback; Back preserves playback/navigation. Existing remote/streaming/DRM integrations remain.
- Added scripts/setup-player.cjs: pinned Windows x64 mpv archive, SHA-256 verification, portable install, licence/source references. Both CMD scripts now prepare playback; npm build hooks also prepare it. Binaries are ignored and copied as extraResources. No npm dependency or system-codec/association changes. App/package/label version is 0.14.0; schema remains 1.
- Files: app.js, electron/main.cjs/preload.cjs, index.html/style.css/sw.js, package.json/package-lock.json, .gitignore, BUILD-WINDOWS.cmd/RUN-DEVELOPMENT.cmd, new modules/scripts above, tests/music-player.test.cjs/player-smoke.cjs plus desktop/home-layout/artwork test updates, README.md, TEST_REPORT_v0.14.txt and docs/DEV_LOG.md.
- Verification: 75 automated tests; Electron regression smoke with deletion/incomplete/missing-root cases; native mpv/renderer smoke with grouping/search/tag preservation/reference cleanup, queue/automatic audio advance, pause/seek/cache change; unpacked x64 packaging. Synthetic 5.1 source decoded as 6 channels and output negotiated stereo (2), zero reported dropped frames in a short sample. Physical surround/Atmos, receiver passthrough, HDR/4K/network-library performance and final installer deployment remain untested.
- Data: additive music/catalogue/player settings are backed up; queue is ephemeral. Completed scans remove only missing index records and corresponding Home/playlist/hidden/order references. Keep a JSON backup if stale references must be retained. Rollback reverses only this step's reviewed hunks/new files and version/package changes; preserve user media/security state and prior dirty work. Old Series patch is historical, not a current rollback. No commit or DOCX was produced; Markdown log remains authoritative while the renderer is unavailable.

## 0.13.0 — 21 November 2026 — PIN-paired PWA remote

- Request: a mobile/tablet/laptop remote with launcher discovery, persistent four-digit PIN pairing, arrows/OK/Back, trackpad and Home using Alt+F4. Added remote/ PWA assets, remote-renderer.js desktop settings/navigation, electron/remote-server.cjs HTTPS/pairing/discovery service and electron/remote-tls.cjs local certificate generation. Integrated main/preload, menu, package assets/checks and service-worker cache. Extended launch-session helpers for bounded native input and targeted Alt+F4; normal local Home behaviour remains intact.
- Hosting defaults off. PINs are salted/hashed and never stored on the remote; random permanent device tokens are stored locally and as hashes on the host. Changing PIN/revoking devices invalidates access. Pair/control endpoints enforce origin/host checks, body/action bounds, lockouts/rate limits and private/loopback IPv4 access. TLS trust is explicit per device; no trust roots/firewall rules are silently installed. Refresh certificate is available after address changes/expiry.
- Discovery uses local UDP multicast between enabled launchers; a browser opens one known launcher first and lists peers through it. Certificate setup uses TCP 9291, HTTPS/PWA TCP 9292 and discovery UDP 49292. Back follows Series/panels/browser history or app Escape semantics. External controls only target the identified launch window and fail visibly when Windows denies focus/input.
- Verification: 72 tests passed, real TLS auth/persistence/revocation/lockout checks, two-instance discovery and phone/tablet Chromium PWA smoke, existing desktop smoke, native disposable-window arrow/Alt+F4 tests (with explicit fixture foreground permission) and unpacked x64 packaging. Physical mobile certificate trust/install, hardware touch, separate-PC firewall/discovery and actual streaming players remain untested. A native focus denial was reproduced; no unrelated-window fallback is used.
- Touched: the new modules/assets above; app.js, index.html, sw.js, electron/main.cjs/preload.cjs/launch-session.cjs/launch-session.ps1, package.json, tests/launch.test.cjs/launch-close-smoke.cjs, new tests/remote.test.cjs/remote-smoke.cjs, README.md and docs/DEV_LOG.md. No dependencies/runtime/version/schema changes. Both CMD scripts remain available unchanged.
- Data/rollback: remote security state is separate in the user profile's remote-control/remote-settings.json, excluded from library exports. Disable remote before reversing only this step's hunks/new files; preserve prior dirty/staged work and user data. Previously paired clients lose service after rollback. Do not reset the tree or apply the old Series patch as current rollback. Markdown development log remains authoritative; no DOCX renderer is installed.

## 0.13.0 — 21 November 2026 — Close the opened window on Home

- Request: close the opened app/file when Home is selected. Added electron/launch-session.cjs and launch-session.ps1 to identify the launched window and send normal WM_CLOSE. Updated electron/main.cjs to share this lifecycle between shortcut launches, indexed files, Home actions and Ctrl+Alt+H. Embedded sites still close inside the launcher.
- The tracker matches a foreground or newly visible window by launch PID, executable, Store package (including hosted child windows), file/protocol association, filename title or browser identity; it freezes HWND/process start identity and revalidates before closing. It never selects an unrelated window solely because it is new. Save prompts/refused closes keep the app active for confirmation/retry. Missing identity is reported, with no forced termination. Apps that minimise to tray may require their own Exit command.
- Updated app.js help, README.md, package.json syntax/ASAR configuration, tests/launch.test.cjs, new tests/launch-session.test.cjs and tests/launch-close-smoke.cjs, plus docs/DEV_LOG.md. Both CMD entry scripts remain unchanged; their build/check workflow picks up this step automatically.
- Verification: npm run check passed 68 tests. Native disposable Windows fixtures verified launched-process close, file-player title matching, rejected close/retry and unmatched-window safety. Existing desktop smoke passed. Unpacked x64 packaging passed and the PowerShell helper exists outside ASAR. Specific Store apps/default players, elevated apps, tray-exit behaviour and installed-build execution remain manual checks.
- No dependencies, stored data or schema changes; earlier dirty/staged work is preserved on feature/home-closes-launched-window. Rollback only this step's hunks/new files and package settings; never reset the whole dirty tree or use the old series patch as a current rollback. DOCX remains deferred; Markdown is authoritative.

## 0.13.0 — 21 November 2026 — Hidden Home edge and fullscreen

- Request: remove the permanently visible Home tab and reveal it on mouse/touch at the chosen side, including fullscreen apps. Updated electron/home-button.cjs, main.cjs, home-button.html, home-button-ui.js and home-button-preload.cjs; updated app.js help and README.md.
- The label is completely hidden until an invisible 8-pixel zone at the configured height is reached. Touch reveals first; a separate tap returns. A native cursor watcher detects the edge even when covered, full display bounds replace work-area positioning, and the non-activating top position is refreshed. Hide/close stops the watcher. Existing per-app/global settings and Ctrl+Alt+H remain.
- Verification: npm run check passed 62 tests; npm run test:desktop passed; node tests/home-edge-smoke.cjs verified hidden pixels, reveal composited above a real fullscreen fixture, preserved player focus, simulated touch and Home return. Added tests/home-edge.test.cjs and tests/home-edge-smoke.cjs. Physical touch, specific streaming apps, elevated/exclusive fullscreen and installer deployment remain untested.
- No dependency/version/schema/data changes. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain available unchanged. Existing uncommitted/staged work is preserved on feature/hidden-home-edge; no commit was made.
- Rollback: reverse only this entry's overlay, help and test changes; preserve earlier work and settings. The old series patch predates this step and must not be treated as a current-tree rollback. docs/DEV_LOG.md records details; DOCX export remains deferred because the required renderer is unavailable.

## 0.13.0 — 20 November 2026 — Windows script follow-up

- Request: retain simple build/development scripts for subsequent iterations, changing them only when needed. Added BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd; recorded the ongoing instruction in AGENTS.md and usage in README.md, with verification in docs/DEV_LOG.md.
- Build installs locked dependencies, runs checks and creates the existing installer/portable targets. Development installs missing dependencies and launches Electron. No runtime, dependency, version or stored-data changes; build reinstalls node_modules.
- Verification: npm run check passed all 60 tests; ten isolated cmd.exe cases with mocked npm passed for success, install fallback and early failure handling. Pauses/Explorer were suppressed in test copies. Full dependency download, installer build and double-click interaction were not rerun for this script-only step.
- Rollback: remove only the two new scripts and this step's documentation/instruction additions; preserve earlier staged work. The historical v0.12_to_v0.13.patch predates this follow-up and may require manual resolution for overlapping documentation hunks.

## 0.13.0 — 20 November 2026

- Request: group Series by show, season and episode; find suitable online imagery with a chooser for plausible alternatives; support custom show icons and controllable backgrounds.
- Added series-utils.js for reversible filename/folder inference, remake separation, natural ordering, readable episode labels, background validation and explicit grouping overrides. Added series-ui.js for three-level navigation, scroll-aware Back controls, show icons, candidate selection, global/per-show background settings, attribution, preference persistence and manual grouping correction.
- Added electron/series-artwork.cjs for TVmaze plus optional TMDB search, conservative identity/year ranking, original-name aliases, provider deduplication/failure handling and backdrop/season-image retrieval. Extended electron/main.cjs and preload.cjs with the corresponding native operations while retaining existing launch/player controls.
- Integrated app.js, index.html and style.css; kept file IDs/playlists/Home pins unchanged, deferred old per-episode automatic reference searches in favour of shared show references, preserved grouping through batched scans, and made settings writes atomic. Updated package.json/package-lock.json to 0.13.0, included the new assets/checks and advanced the PWA cache in sw.js. No dependency changes.
- Files for evidence: tests/series.test.cjs (seven behavioural tests), expanded tests/desktop-smoke.cjs, adjusted version/backup expectations in tests/home-layout.test.cjs and tests/media-artwork.test.cjs, README.md, docs/DEV_LOG.md, TEST_REPORT_v0.13.txt and a scoped v0.12_to_v0.13.patch.
- Verification: npm run check passed all syntax checks and 60 tests. Real Electron desktop smoke passed grouped navigation, episode routing, candidate selection, opacity/off controls, custom icons, reload/backup/import persistence, atomic preference writes and manual grouping preservation on a simulated rescan. Screenshots of all three levels were inspected. Live TVmaze returned the intended show and nine season posters; TMDB ranking/failure handling used fixtures because no user key was supplied. Unpacked Windows x64 packaging completed with the series assets.
- Untested: actual-library naming accuracy, real player playback and remote input, TMDB authentication/live images, final installer installation and streaming-service playback. No audio/DRM capability claims.
- Data: schema version 1 retained; optional per-show preferences and grouping fields are exported/imported. Source paths, files, user accounts and production profiles were not changed by tests. Automatic online lookup remains opt-in; an explicit artwork search is user-triggered.
- Rollback: earlier uncommitted work remains intact. Review and reverse only v0.12_to_v0.13.patch after git apply --reverse --check succeeds; never blanket-reset the working tree. Backed-up prior source is under .drm-tools/series-baseline. Keep user media/settings; older code ignores optional new fields. DOCX rendering remains unavailable, so docs/DEV_LOG.md is authoritative.

## 0.12.0 — 20 November 2026

- Request: make Store shortcuts resilient to updates; improve indexing, metadata and thumbnail selection; show photos; restore removed shortcuts; add a positionable Home overlay.
- Windows apps: added stable AUMID selection, safe recovery of uniquely matched WindowsApps paths, and rapid-process-handoff handling. Added one edge Home overlay with global/per-shortcut settings and retained keyboard recovery paths.
- Media: batched discovery writes (250 records/transaction), bounded parallel file stats (32), deferred metadata/artwork queue without the first-20-item cap, missing-preview work for existing records, cached FFmpeg video frames with timestamp preview/save, Windows/photo thumbnail generation and contain scaling for manual images. Source files are never rewritten.
- References: release/episode filename cleanup, cached provider results, optional keyless TVmaze TV fallback, editable search title/year, online descriptions/source in Media details, and local-frame fallback for broken online images. TMDB movie lookup still needs a user key; online sending remains opt-in.
- Hidden items: separate Hidden files and Hidden Shortcuts controls; previously unpinned shortcuts/playlists are recoverable from existing records without a data migration.
- Files: app.js, index.html, style.css, media-artwork.js, electron/main.cjs, electron/preload.cjs; new electron/windows-apps.cjs, media-preview.cjs, home-button.cjs, home-button-preload.cjs, home-button.html and home-button-ui.js; package.json/package-lock.json (ffmpeg-static 5.3.0, unpack rule and checks), sw.js (v12 cache), .gitignore (private old EVS backup), affected regression tests plus new media-home-improvements.test.cjs/desktop-smoke.cjs, README.md, docs/DEV_LOG.md and TEST_REPORT_v0.12.txt.
- Verification: npm run check passed 53 automated tests and all syntax checks. Real Windows/Electron desktop smoke passed timestamp-distinct frames, photo decoding, full/incremental indexing and renderer import, manual-edit preservation, hidden-shortcut restore, contain scaling, Store picker/per-app settings and overlay return. Windows enumerated 47 registered apps including Spotify. A public TVmaze sample lookup matched the intended series. Synthetic discovery of 1,000 empty media files took about 21 ms locally; no comparative real-library speed claim is made.
- Build: an isolated Windows unpacked build completed and included FFmpeg plus its licence/README notices. Installer installation, Spotify playback, actual Store-update lifecycle, network libraries and exclusive fullscreen overlays remain untested. No streaming player/DRM modifications were made.
- Data: existing IndexedDB schema/version, pins, hidden files, manual artwork, launch arguments and branding remain. Additive preview/reference/Home settings are exported. Generated JPEG cache lives in userData; verification uses an isolated test profile, not production data.
- Rollback: no commit was made. Earlier uncommitted v0.4–v0.11 work was preserved; avoid blanket git restore/reset. Reapply your own v0.11 source backup or reverse this feature's reviewed hunks, including its dependency change, then reinstall matching dependencies. Preserve source media, settings and the private EVS directories. DOCX export is deferred because the required renderer is absent; docs/DEV_LOG.md is authoritative.

## 0.9.0 — Context menus, usable drag-and-drop, searchable Help
- Replaced hourglass with an SVG magnifying-glass icon.
- Removed visible Home sorting controls, informational subtitles, tile three-dot actions and drag instructions/toasts.
- Added compact pointer-positioned context menus: right-click Home background to sort; right-click tiles for actions.
- Reworked hold-to-drag using pointer tracking on window, pointer capture, floating drag preview and persist-on-drop.
- Added searchable Help articles, including shortcut, scan, context-menu and keyboard instructions.
- Kept existing Electron launch, indexing, backups and theme modules unchanged.
- Touch dragging consumes gestures starting on tiles; scroll through gaps between tiles.
- Static and Node regression tests passed; live Windows mouse/touch tests remain necessary.

## v0.5.0 — Windows Window Mode controls (5 November 2026)
- Added per-local-shortcut Window Mode: Normal, Maximised, Full-screen (F11), and Chrome/Edge Kiosk (best effort).
- Added a Windows PowerShell helper that snapshots top-level windows *before* app launch, then identifies a newly opened target window, maximises it and optionally sends F11 when focus is obtained.
- Special-case support for chrome_proxy.exe: monitor the actual Chrome window rather than incorrectly treating early exit of the proxy process as closure of the application.
- Added window-mode status feedback for window identification and focus failures.
- Preserved all saved shortcuts and database schemas; missing windowMode defaults to Normal.
- No changes to media indexing, tiles, website launching or playlists.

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

## v0.4.0 — Windows local application targets (5 November 2026)
- Added a shortcut type selector: website/app URI or local Windows application/shortcut.
- Added Browse for .exe and .lnk; retained manual path entry for paths containing spaces and UNC locations.
- Added optional separate command-line arguments and working directory for .exe targets. Arguments are parsed without shell expansion, with quotes grouping spaces.
- Launches existing .lnk targets through Windows shell, preserving settings already stored in those shortcuts. Extra arguments/working directory for .lnk are deliberately disabled to avoid conflicting configuration.
- Saved shortcut format gains optional `kind`, `executable`, `arguments`, `cwd` properties. Existing URL shortcuts and older saved .exe entries remain readable.
- Added four automated launch/editor tests; all 10 tests pass in mocked Electron environment.
- No change to existing media indexing, playlists, tile layout, or website launch modes.

## v0.6.0 — Invisible scrollbars, unchanged scrolling
- Launcher CSS hides vertical and horizontal scrollbar tracks in the main UI, without changing overflow or scroll behaviour.
- For websites opened **Inside launcher**, Electron inserts user-origin scrollbar-hiding CSS after each page load. Wheel, keyboard, touchpad and touch scrolling remain available, subject to site controls.
- Direct launches of chrome.exe, chrome_proxy.exe and msedge.exe automatically receive Chromium `--hide-scrollbars` (unless already present); existing saved arguments are unchanged. Chromium/Chrome can ignore that switch when reusing an existing browser process/profile.
- Unrelated local apps and .lnk shortcuts are unchanged: Electron cannot inject CSS into arbitrary external windows.
- Four new tests added; 18/18 automated tests passing (mocked Electron, not Windows integration).

## v0.7.0 — Version indicator and appearance customisation
- Added a visible installed-version label at the top of the settings menu, tied to APP_VERSION and package.json.
- Added Midnight, Slate, Light, E-ink and Warm theme presets with per-colour overrides for backgrounds, menus, tiles, text and accents.
- Added optional per-shortcut tile background colours without changing icon artwork.
- Appearance persists in the existing IndexedDB prefs record and is included in JSON exports/imports.
- Retained auto-index preferences when changing the appearance, and vice versa.
- Updated service worker cache version so browsers load updated CSS and JavaScript.

## 0.8.0 — Curated Home, hold-to-reorder and sorting (8 November 2026)
- Home now displays **only pinned items**. Folder scans populate the Movies, Series, Music and All Files sections but do not automatically add media files to Home.
- Added a contextual `⋯` action to every tile: pin/unpin Home; edit/delete existing shortcuts and playlists. Removing a media item from Home does not delete the actual file.
- New playlists remain in the Playlists section until explicitly pinned. New shortcuts continue to appear on Home by default. On first upgrade, existing shortcuts and playlists remain on Home, but existing indexed media files are removed from automatic Home display.
- Hold a tile for roughly 320 ms and drag to another tile to reorder Home; order is persisted. Sorting supports manual, alphabetical, natural numeric, newest first and oldest first.
- Home pins and sorting preferences are included in JSON backup and import. Existing IndexedDB schema and media scan logic are preserved.
- Added dependency-free `home-utils.js` and five regression tests. Updated app and PWA cache versions to 0.8.0.

## 0.10.0 (2026-11-09)
- Read supported embedded media metadata and artwork in Windows Electron using `music-metadata`.
- Added optional conservative TMDB film/TV matching (user-supplied API key) and MusicBrainz/Cover Art Archive music lookup.
- Added persistent manual thumbnail override, custom display title, and context-menu lookup/clear actions.
- Added custom generic glyph/image icons per file extension, ability to register additional extensions and assign group, and added support for scanning those extensions.
- Added Refresh metadata & artwork for existing indexed files; preserved manual selections on re-index.
- Preserved Home Screen curation, existing launch modes, settings, and playlists.
- Expanded automated test suite; API keys omitted from JSON backup exports.

## 0.11.0 — Hidden media and reordering
- Added Hidden items library tab, searchable with the explicit Include hidden toggle.
- Added Hide from library / Restore to library to media context menus. Hidden-item identifiers are independently persisted in preferences and the visibility flag is retained during rescans, metadata refresh and imports.
- Added persisted manual ordering for indexed media and reworked Home tile dragging: mouse movement starts a drag immediately after a small threshold; touch requires a hold. Dragging no longer depends on a still pointer surviving the old hold timer. The native browser image drag is suppressed.
- Export/import includes manual library order and hidden-file identifiers; existing data schema remains compatible.
- Limits: renamed/moved media receives a different path-derived ID; a new item may need to be hidden again. Windows mouse/touch testing remains necessary.
