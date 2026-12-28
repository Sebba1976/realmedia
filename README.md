# Real Media Launcher v0.17.2

## v0.17.2 — Optional Android TV audio feasibility lab

The standalone [Android TV lab](labs/android-tv-audio/README.md) tests an official accelerated TV image and real browser/Android/WASAPI capabilities without changing the launcher or playback modes. The tested six/eight-channel diagnostic sources reach a stereo guest mixer and stereo Windows loopback; AC-3/E-AC-3 direct playback is unavailable in this image. Full runtime integration is withheld rather than claiming streaming surround works. Service installation/playback requires normal store/account eligibility and remains untested. See the [feasibility matrix and change record](docs/ANDROID-TV-FEASIBILITY.md), its DOCX export and measured JSON. Existing playback, styling, multicolour subtitle option, settings and Windows/development entry points are retained.

## v0.17.1 — Retain the compact subtitle menu and adjust subtitle appearance

The player restores its previous compact Audio/Subtitles fields and panel styling, while keeping choices inside the window so they remain available without a focus glitch. Successful selection still closes the menu and resumes normal fading. **Appearance & colours → Subtitles** adds optional custom colour and size (50–200%; 100% is normal). Save applies the settings to text subtitles in the launcher's native player; Cancel leaves them unchanged. Untick the option to restore file styling. Bitmap subtitles and file-authored colour tags may retain their own colours; external streaming apps retain their own settings. Existing preferences and data are preserved. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain included unchanged.

## v0.17.0 — Stable subtitle selection on the player and remote

The video player's Audio and subtitles button now opens a stable in-window list. It stays open while choosing, accepts mouse/keyboard/remote arrows and OK, closes after a successful choice, then resumes the usual five-second control fade. Track controls are preserved across playback updates. The phone's device-title menu adds **Subtitles**, listing the current local video's tracks and **Subtitles off**; selection returns to remote controls. Old lists cannot change a replacement video. Streaming apps retain their own subtitle controls. Existing subtitle defaults, pairing, profiles and media remain unchanged. BUILD-WINDOWS.cmd/RUN-DEVELOPMENT.cmd remain included unchanged.

## v0.16.9 — Restore native controls and include the Windows streaming host

Native control now restores and verifies the tracked app's focus before sending input, including apps that reuse an existing background window such as Spotify. Tiny/disabled startup windows are skipped; unavailable windows, focus refusals and blocked input have separate messages. Home and other applications retain their existing close behavior.

Website tiles now offer **Windows streaming player (WebView2; experimental)** in Edit → Website launch mode. This is a compiled, packaged Windows playback surface, replacing the previous lab-only work with a usable option. It uses persistent, separate site profiles and the normal Microsoft WebView2 runtime. A real silent E-AC-3 sample completed with six-channel decoder metadata; protected Apple TV/Prime/Disney playback and physical surround output remain unverified. Existing tiles keep their modes. See [streaming audio and verification](docs/STREAMING-AUDIO.md). BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd automatically prepare the host through package hooks.

## v0.16.8 — Remote scrolling, TV arrows and display modes

The mousepad has labelled scroll up/down buttons beside it, and play/pause uses fixed SVG artwork across Android, iOS and browsers. Tap the device title to select Dark, Light, E-ink high contrast colour or monochrome; the choice stays on that remote. TV items navigation uses Windows accessibility to focus neighbouring items in opened apps/websites and scroll them into view where supported. App keys restores the app's original arrow behaviour. Editing, unsupported screens, Home/Back and native playback controls retain their existing paths. Service support depends on the controls each app exposes; live Netflix/Apple TV/Prime navigation has not been verified. See [remote controls](docs/REMOTE-IDENTITY.md).

## v0.16.7 — Publish both mobile remotes with each release

Every new main-branch version now builds Windows, the signed Android APK and the iPhone/iPad sideload IPA before publication. Both remotes, their SHA-256 checksums and build records appear together in GitHub Releases. The final gate downloads and verifies all packages/source versions plus the Windows update manifest; a failed or missing platform leaves the release unpublished. Android CI uses the original signing identity from encrypted Actions secrets and checks its public fingerprint, preserving APK update compatibility. iOS still requires signing/provisioning with the user's Apple account in a sideloading tool. See [release setup](docs/UPDATES.md), [Android](docs/ANDROID-REMOTE.md) and [iOS](docs/IOS-REMOTE.md). Existing local build/run entry points remain available.

## v0.16.6 — Sideloadable iPhone/iPad remote

The native iOS remote includes an offline connection screen, saved host, Bonjour discovery and the existing PIN-paired remote interface/full-screen mirror. The launcher now advertises a standard Bonjour service alongside existing ID/name and Android discovery. The iOS remote IPA workflow builds a real arm64 device IPA on a GitHub Mac runner, verifies its native parser, icons/identity/code seal and checksum, and uploads it as an artifact. Your sideloading tool signs/provisions it with your Apple account; no Apple credentials are stored in the repository. See [iOS sideload/build instructions](docs/IOS-REMOTE.md). Existing desktop/Android build entry points remain unchanged.

## v0.16.5 — Full-screen mirror and Android APK

Mirror screen now fills the viewport/native full-screen where available, with a small close button at the top right. The header/extra toolbar are hidden; fitted imagery, pinch/pan, tap and scrolling remain. Close, browser exit-full-screen and Android Back return to controls.

The new **Real Media Remote** Android APK has a native connection screen and local launcher discovery available even without a host. It loads the existing PIN-paired remote from the PC, remembers its address, supports native full-screen and keeps normal HTTPS verification. Use the PC's HTTP option for certificate-free local setup. `BUILD-ANDROID.cmd` / `npm run build:android` produces a signed APK and checksum in dist using locally downloaded official tools. Preserve the private ignored Android signing files for future updates and second-computer builds. See [Android installation/build instructions](docs/ANDROID-REMOTE.md). BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.16.4 — Keep the remote stable during use

Brief heartbeat/control/preview failures now retry without replacing the controls or closing Shortcuts/Mirror. Recovery setup appears after repeated failed health checks spanning at least 12 seconds; revoked pairing or a different launcher identity still stops control immediately. Rapid commands are sent in order, while busy/rate-limit/PC-confirmation messages appear discreetly over the current screen. Discovery cannot redirect a paired session to another address or overwrite a recovered session. Pairing and the existing layout remain intact; see [remote stability and recovery](docs/REMOTE-IDENTITY.md). BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.16.3 — Allow cold native-helper startup during release tests

The Windows media-helper integration test now allows 30 seconds for PowerShell startup and C# compilation on fresh hosted runners, logs startup timing and captures bounded helper output on failure. The application retains its normal five-second startup/three-second command limits, and the test still requires a real helper to reject unsupported commands. The 0.16.2 hosted run stopped at this test before building an installer; push the corrected source to main to build 0.16.3. Rerunning the old run uses its original commit. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.16.2 — Friendly remote names and compact controls

Mobile remote settings now offer **Use Custom Name** (for example Living Room), with the PC network name used when unticked. The phone title opens connection/search, Mirror screen, Shortcuts and Forget options. Working controls hide pairing/connection clutter and include volume and play/pause. Shortcuts copies pinned Home tile images and styling, adapts to the display, and returns to controls after selection.

Recovery probes remembered names/addresses without needing the previous host. The installed HTTPS shell caches those tools; browsers cannot enumerate every unknown LAN PC. A certificate-free HTTP remote is available for a trusted home network, retaining PIN/token checks. Bookmark that route: full offline PWA caching still requires trusted HTTPS. Existing HTTPS, identity and credentials are retained. See [remote setup and limitations](docs/REMOTE-IDENTITY.md). BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

An installable Windows media home screen, with the existing browser/PWA mode preserved.

## v0.16.1 — Keep website sign-ins in external full-screen

Website tiles saved as External full-screen now use a normal Edge profile with a new full-screen window, rather than InPrivate kiosk mode. The user confirmed Prime Video uses that option; kiosk's disposable storage explained its repeated sign-in. Existing tiles keep their saved mode and require no recreation. Sign in once after updating: previous kiosk credentials were not retained. Normal Edge, the default browser and embedded streaming view have separate browser profiles; sessions can still expire according to the site and browser privacy policies.

The existing Windows helper provides a focused F11 fallback when needed, skips toggling already-full-screen windows, and is now correctly unpacked for installed builds. Home/Alt-F4 continue to close only the tracked window. Explicit native-app Kiosk mode remains available with a clearer sign-in warning. No passwords/cookies are copied, no browser privacy policy is changed, and no DRM scripts or security settings are modified. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.16.0 — Publish verified releases on clean runners

Release verification now reads a small identity record written by the packaging hook on every Windows build. It no longer depends on electron-builder's optional builder-effective-config.yaml, whose absence on clean GitHub runners blocked 0.15.8/0.15.9 publication after their draft installers uploaded. App ID, original icon, installer settings, source/version, unpacked native helpers and playback runtime checks remain enforced; missing or stale identity records fail safely. The record includes only selected identity settings, never publishing credentials.

The existing 0.15.9 draft was independently downloaded and verified, including all asset hashes, installer manifest checksum, committed source, compiled icon, helper layout/runtimes and actual packaged helper behavior, then published as latest. Its public update feed and live updater detection were confirmed. The obsolete 0.15.8 draft remains untouched; 0.15.7 failed tests before an installer was produced. Commit/push this 0.16.0 source fix to enable the corrected guard in future GitHub builds. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.9 — Set up a second development computer

[SETUP-LAPTOP.ps1](SETUP-LAPTOP.ps1) bootstraps a Windows x64 laptop from the existing Sebba1976/realmedia repository. Install Git and Node.js 24 first; the script clones main, optionally sets repository-local commit identity, installs locked dependencies, prepares the verified player and runs checks. It can be copied/downloaded as a standalone file before the laptop has a checkout. It refuses dirty, mismatched or non-main existing folders and never stages, commits, pushes or resets work.

See [the two-computer setup and handoff guide](docs/TWO-COMPUTERS.md) for exact laptop commands and the desktop/laptop workflow. Commit **and push** before switching computers, then fetch/fast-forward the same branch before editing elsewhere. Unfinished work can travel on a shared feature branch without triggering a main-branch release. App data, local media paths, API keys and pairing remain separate per computer. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.8 — Remote PWA automatically refreshes

Open phone remotes check for a new interface every 30 seconds, when brought back to the foreground, and when the network reconnects. Once the PC has the updated launcher, the PWA caches the complete new shell and automatically reloads open remote windows once. Pairing and the saved launcher ID remain intact. A failed/offline download keeps the working version; controls and mirror frames are never cached. Remote reloads affect the phone interface, not playback on the PC.

Every version:next now advances the remote service-worker revision too, so future layout/functionality changes trigger this process. Already-open older remotes may need one close/reopen for their browser to check for this first upgrade. Suspended phones update when resumed; they need the launcher reachable and certificate trusted. This is a local update check, not an Internet push service. The pending 0.15.7 fixes are retained. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.7 — Restore Windows release identity and app tracking

The hosted release configuration now inherits the normal Windows build settings. Earlier hosted builds omitted the original icon/app ID, native helper unpacking and resource rules. This caused the generic Electron icon and could make app launches report **Automatic close unavailable**. The existing icon, app ID, installer options and external helpers are retained in both build paths. A post-build package check blocks publication when identity or required resources are wrong.

Windows taskbar identity now explicitly matches the original installer. Existing user Start menu/taskbar links pointing to this exact installed executable have only their identity/icon repaired in place; names, paths, targets, arguments and other apps' links are retained. Missing links are not recreated or forcibly pinned. If an earlier update already removed a pin, pin the corrected Setup installation once. Full installer-cycle pin retention still requires testing on your Windows account. Library, app tiles, preferences and external apps are not reset. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.6 — Phone remote follows the launcher ID

The phone remote can use a permanent `.local` address derived from the launcher's existing unique ID, rather than a DHCP address. The PC advertises that name using mDNS while remote hosting is enabled. Remote settings display the ID and permanent address; the phone also has **Find launcher by ID**, available even in its offline cached shell. IP entry and existing launcher scanning remain available.

Existing users: in **Mobile remote control**, leave the PIN blank, select **Refresh certificate** and save once. Download/trust that certificate on the phone using the Setup address, then open the **Permanent remote** address, pair once there, and install/bookmark the remote from that permanent address. The old IP-based shortcut is a separate browser origin and should be replaced. Subsequent DHCP changes keep the same name, certificate and pairing. New setups can use the permanent address immediately after certificate trust. See [remote identity setup](docs/REMOTE-IDENTITY.md).

The phone and PC must share a network that permits mDNS (UDP 5353) and HTTPS remote traffic. Networks with client isolation or blocked multicast, and phones without `.local` resolution, require the IP fallback. No Internet discovery service or new firewall rule is installed. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.5 — Video startup recovery and phone reconnection

A video that does not advance after eight seconds receives one precise seek at its existing position. This preserves the opening and respects Pause/Back. Network buffering receives up to 30 seconds before recording a diagnostic. A remaining stall writes `playback-startup.json` in the active app data folder, containing engine state without media paths or credentials. The reported problem files still require a live retest.

Mobile remote control now lists physical network adapters first, flags certificates that no longer cover current addresses, and bounds phone requests so a lost connection cannot lock the trackpad. After installing this version, open **Mobile remote control**, leave your PIN blank and select **Save and restart remote**. Open the current home-network Remote address on the phone. If there is a certificate warning, use **Refresh certificate**, save, then download and trust it again from the current Setup address. Refreshing changes certificate trust while retaining paired-device credentials. Check that Windows allows the launcher on your private network if even the HTTP Setup address is unreachable. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.4 — GitHub setup without working WinGet

SETUP-GITHUB.cmd now checks PATH, standard CLI locations and a cached project-local portable copy before offering installation. If WinGet cannot start (including the Windows "no package identity" error) or installation fails, setup downloads the official GitHub CLI ZIP, verifies its published SHA-256 checksum, checks archive paths and validates the executable. No administrator access or system PATH change is needed for the portable fallback. GitHub credential-helper configuration is now local to this repository.

See [setup troubleshooting](docs/GITHUB-SETUP.md#if-winget-fails-or-reports-no-package-identity). `node scripts/github-cli.cjs` bootstraps just the CLI; it does not sign in or publish anything. Review/commit project changes before running the full setup again. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.3 — Guided GitHub repository setup

See [GitHub setup instructions](docs/GITHUB-SETUP.md) for the precise repository/settings choices. Run **SETUP-GITHUB.cmd** after reviewing and committing the app changes. It offers GitHub CLI installation, signs in through GitHub's browser flow, asks for your owner/name, and shows a concrete CONNECT preview before creating/linking a public repository and pushing the committed revision to main. It never stages/commits files, force-pushes or replaces a different origin.

The helper configures a new/empty repository for GitHub-owned Actions, retains existing project policies, saves the app update URL while preserving preferences, and requests the initial Windows release. The actual URL is printed and saved in the ignored local-config/github-update-source.txt reference. Offline preview: `SETUP-GITHUB.cmd --dry-run --owner YOUR-ACCOUNT --name real-media-launcher`. No password/token is accepted by the script; GitHub CLI handles authentication. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd remain unchanged.

## v0.15.1 — In-app updates from published Git commits

**Menu → App updates** provides a configurable GitHub release repository, optional startup checks, manual Check/Download, progress and explicit **Restart and install**. Downloading never installs automatically; normal app exit never installs an update. Windows Setup builds support installation; portable copies link to manual release downloads and development mode explains that installation requires the desktop build. Library data, settings, media folders and pairing remain intact.

The new Windows release workflow builds a draft on a **new-version commit pushed to the repository's default branch**, then publishes the installer, block map and `latest.yml` after checks/build/upload succeed. Already published versions are not overwritten. Continue advancing the iteration once per requested change with `npm run version:next`; local commits alone do not publish a Windows installer. No Git remote is configured in this checkout yet, so the live update source must be connected before live updates can work.

See [update setup and release instructions](docs/UPDATES.md) for initial installation, GitHub setup, private-source/public-release hosting and rollback. Both CMD entry points retain their existing workflows. The new `electron-updater` dependency supplies the supported NSIS update transport; no publishing credentials are bundled in the app or library exports.

## v0.15.0 — Playback startup, Back/queue choices and network folders

Playback waits for the native file-loaded event before explicitly unpausing. Read-ahead remains configurable, with the existing memory caps, but initial playback no longer waits to fill that target. Cache recovery after an underrun targets at most one second of media. No automatic seek or skipped opening frames are used. Synthetic short-file and paused-to-new-file starts are tested; the originally affected videos still require a check on the user's media/hardware.

**Back** from video pauses and returns to the library; **Return to video** resumes that position. Selecting a different playable item while media is loaded opens **Play now / Add to queue / Cancel**. Play now replaces the current queue, Add to queue appends without resuming or replacing the paused file, and Cancel keeps the current session. Automatic next-in-queue playback proceeds without this prompt.

While the Windows launcher is open, configured UNC folders and mapped network drives receive a read-only directory keepalive request every **60 seconds**. At most two hidden workers run concurrently, each with an **8-second timeout**. Local disks receive no directory probe; removing a source or closing the launcher cancels its work. No credentials, index entries or media files are changed. This generates normal share traffic; it cannot guarantee that a NAS or router ignores its own sleep/disconnect policy. Real NAS packet captures and sleep-policy behaviour remain unverified.

Existing settings, buffer targets, library data and pairing are preserved. Restart the app to use this iteration. Both Windows CMD entry points retain their existing workflow.

## v0.14.8 — Launcher and remote usability

Arrow navigation now reaches the top section tabs: Up from the first tile row, Left/Right to select, then OK/Enter to switch screens. Keyboard arrows use the same navigation while text fields and playback retain their controls. The remote has a top-right hamburger button that opens the launcher's existing menu; **Close app** is the first menu action. Closing an external app to reach that menu still honours save confirmations.

Closing the mouse/trackpad clears queued movement and hides the launcher pointer. The existing three-second video cursor timer remains; browser playback also hides the cursor when its controls fade. Windows video refreshes its scoped cursor on restoration as well as hiding.

In **Mirror screen**, pinch with **two or more fingers** to zoom between 1× and 4×. Drag one finger to pan when zoomed, slide two fingers to scroll the controlled app, and tap **Reset zoom** to fit the preview again. Zoom stays on the remote and tap coordinates follow it. Tile images fit without cropping or stretching, and secondary descriptions below tile names are removed. Text fields offer native cut/copy/paste menus on right-click or touch hold.

Restart the launcher and reload the remote to load this iteration. Existing media, settings and pairing remain intact. Both Windows CMD entry points keep their existing workflow.

## v0.14.7 — Media-folder manager and three-second cursor hiding

Open **Menu → Media folders** to see connected source names, paths and indexed-item counts. **Add media folder** opens the folder picker; **Remove** shows an inline confirmation in this screen and never opens Explorer. Removing a source disconnects it and removes its indexed items and playlist/album/Home references. Original media files stay untouched; playlist/album records and unrelated sources remain. Re-adding a removed source scans it again. Folder changes are guarded while a scan or another folder operation is running.

The video cursor now hides after **three seconds without mouse movement**, independently of the existing five-second menu fade. Moving the mouse restores it. Hiding applies over buttons/sliders too; playback telemetry, keyboard commands and a stationary pointer cannot keep restarting the timer. A scoped refresh clears the old hand cursor retained by non-activating Windows video surfaces without moving the system mouse. Browser video shares the same timer, and mpv uses a matching cursor timeout. Remote suppression and fullscreen/taskbar behaviour remain.

Verification: 83 tests plus disposable in-app folder-management and real Windows video/cursor smokes; cancel/removal/add, no picker on removal, untouched media, persistence and stale-reference/late-metadata cleanup; physical cursor hiding over a playback button at three seconds while menus remain visible, movement restoration, native playback/focus/taskbar/photo regressions; unpacked x64 build. Physical touch, other monitor/DPI/GPU configurations and final installed deployment remain untested. Restart with `RUN-DEVELOPMENT.cmd`, or rebuild your installed copy with `BUILD-WINDOWS.cmd`, to use 0.14.7. Both entry points remain unchanged.

## v0.14.6 — Hidden video cursor and remote screen navigation

The mouse cursor now disappears over video when the bottom controls fade after five seconds, or when remote commands hide them. Bottom-edge mouse movement/touch restores local controls and the cursor. The transparent video surface hides when another window gains focus; the cursor is unchanged elsewhere in Windows.

**Remote arrows:** Up/Down/Left/Right highlight library cards, keep movement aligned with rows/columns, and scroll further rows into view. **OK** opens the selected item. A loaded but hidden video no longer consumes library navigation; arrows retain volume/seek controls while video is actually visible. Dialog controls remain navigable.

**Mirror screen:** open the paired remote and tap **Mirror screen**. Tap an item in the fitted preview to select/open it; slide **two fingers** to scroll. Use **Remote controls** to close the view, or **Home** to return to the launcher. In-app video taps toggle pause without showing the TV controls. The preview covers the launcher, embedded website, displayed native video, or identified external app. External taps stay scoped to the tracked window; a covered/unavailable window returns an error.

The existing PIN and saved device pairing protect both previews and input. Previews are JPEGs refreshed on demand at up to roughly twice per second, capped at 1280 pixels wide, with no audio or recording. They are held in memory, excluded from the PWA cache, and stop updating when the view closes or the remote is backgrounded. Expired frames and frames belonging to a previous app cannot dispatch input. Protected streaming previews, physical phones/tablets and other display/DPI configurations remain manual checks.

Verification: 82 automated tests; paired launcher/remote integration with real preview images, arrow selection/scrolling, tap-to-open, browser-generated two-contact touch scrolling and revocation; actual Windows cursor flags during local/idle/remote playback; native button/focus/taskbar/photo regressions; tracked-window tap/scroll and Home-close regressions; phone/tablet PWA and discovery smoke; unpacked Windows build. Restart the launcher and reload the remote once to load 0.14.6. Existing media/settings/PINs are preserved, and both CMD entry points keep their existing workflow.

## v0.14.5 — Bottom-only video controls and subtitle defaults

Video controls now appear only along the bottom. Real mouse/touch presses no longer lose play/pause clicks when playback telemetry updates the icon. Mute shows a crossed speaker and an **Unmute** label while active. The launcher header/library and old playback bar stay hidden behind native video; when browsing the library or playback settings, a small **Return to video** / **Stop** control replaces the old video bar. Music retains its existing controls. Five-second hiding and remote suppression remain.

Under **Menu → Playback quality & buffering**, enable **Start videos with subtitles off** and save. The preference applies to each newly started video, including queued videos, and survives restart/backup. You can still select subtitles manually during playback. Existing installations keep automatic subtitle selection until this option is enabled.

Verification: 81 automated tests, native playback/music queue and desktop regression smokes, plus real Windows clicks for overlay pause/resume/mute/unmute and subtitle-bearing video checks. Physical touch and other display/DPI configurations remain untested. Restart with `RUN-DEVELOPMENT.cmd`, or rebuild the installed app with `BUILD-WINDOWS.cmd`, to load 0.14.5. Both entry points retain their existing workflow.

## v0.14.4 — Transparent video controls, editable TMDB default and photo albums

**TMDB:** the supplied key is applied automatically in the desktop app when no key has been configured. Existing custom keys are preserved. Change it in **Menu → Appearance & colours → TMDB API key**; an explicitly cleared key stays cleared. Automatic online artwork remains governed by its existing checkbox. The private default is in ignored `local-config/tmdb.json` and copied into local builds under `resources/defaults`; it is not committed or included in library exports. A build containing this requested default necessarily contains the key in its resources. Importing an export with an omitted key now preserves the current key. A clean checkout without the private file still builds and permits entering a key manually.

**Video controls:** simple white icons float over the full-size picture, with play/pause and ten-second skips in the centre and timeline, volume/mute, Launcher/Back, Next, Queue, audio/subtitles and quality settings at the bottom. There is no opaque full-width bar or space reserved below the picture. The five-second slide/fade-away behaviour and remote suppression remain; deliberate local input reveals controls again. Music/library controls remain available when the video is hidden. Space/Enter pause, arrows seek/change volume, M mutes and Escape returns to the library. The native video host and transparent controls do not take foreground focus, preventing a tap from activating a separate tool window and revealing the taskbar. Windows' own task switching remains unchanged.

**Photos:** clicking an indexed image opens the in-app viewer. Originals are streamed through scoped local image URLs and fitted without cropping/stretching. Previous/next arrows and the caption hide after inactivity and reappear on touch or pointer movement; keyboard arrows navigate and Escape/Library returns to the launcher. Formats the browser cannot decode may use the existing Windows preview, with a visible notice. Physical decoding support depends on the format/installed Windows support.

Open **Photos → Albums → ＋ Photo album** to name an album and select pictures. Edit an album to add/remove pictures, or right-click a photo → **Photo albums…** to assign it to one or more albums. All photos remains available, and existing sorting/search applies within an album. Albums are saved/exported/imported as references; originals are not moved, copied, edited or deleted. Completed missing-file reconciliation also cleans album references. Remote Left/Right navigates an open photo; Back closes it and Home returns to the launcher.

Verification: 80 automated tests, native AV1/Opus video regression, real player/desktop smokes and a full-screen overlay/photo smoke passed. The integrated check verified a native video tap retained launcher foreground/fullscreen, bottom video pixels remained visible instead of the taskbar, transparent controls dispatched commands, remote use hid them, original images loaded at their expected sizes, photo next/previous/album persistence/export/import worked, stale album references were removed, and changed/cleared TMDB keys survived reloads. The included key was checked against TMDB's configuration endpoint (HTTP 200), without logging its value. Unpacked Windows x64 packaging includes the overlay/image modules and local default. Physical touch, additional display/DPI/taskbar configurations, less common image codecs and final installer deployment remain untested. Restart the launcher to use **0.14.4**; both CMD entry points retain their existing workflow.

**v0.14.3:** removed the native outline, shadow and rounded corners around video playback. Restart the launcher to recreate the video window; playback settings and auto-hide controls are preserved.

Each completed change advances the visible iteration once: `0.13.8 → 0.13.9 → 0.14.0 → 0.14.1`. Developers run `npm run version:next` once per change to synchronise the app label, package/lock versions, README heading and service-worker cache. Rebuilding or testing the same change keeps its existing number. Installer/portable filenames inherit the package version automatically.

## v0.14.2 — Visible native video and disappearing playback controls

The black-video/audio-only issue was caused by Electron's compositor child obscuring the embedded mpv window. The video now uses a plain native host with a private helper that suppresses only that host's unused compositor surface and keeps its mpv child visible. No codec, audio-layout, receiver or library settings are reset. Close and restart the development app with `RUN-DEVELOPMENT.cmd`, or rebuild/reinstall with `BUILD-WINDOWS.cmd`, to use this iteration; editing source does not update an already-running executable.

The bottom playback bar **slides fully down after five seconds without local interaction**. Native video then expands into the space the bar occupied. Move the physical pointer into the bottom area, tap/touch the screen or use a local keyboard control to reveal it again; the five-second timer restarts. Native mouse/touch-compatible presses are observed only over this player's visible window, never consumed or recorded. Browser-only playback uses the same visual hide/reveal behaviour. Launcher/Back, Stop and the emergency keyboard paths remain available.

Authenticated remote control hides the TV's bar immediately and remote commands/telemetry/queued transitions do not bring it back. A stationary pointer at the bottom also does not reveal it. Deliberate local mouse movement/touch takes over and reveals local controls again; the next remote command hides them. This affects visibility only, not PIN pairing or playback quality settings.

Verification: 78 automated tests; native AV1 colour-bar video with six-channel Opus audio verified through actual desktop pixels (23/28 coloured sample positions); five-second hide and full-height resize; remote suppression; native click-to-reveal; shared-player and existing desktop regression smokes; unpacked Windows x64 build with the helper outside ASAR. Physical touchscreen hardware, your particular movie file, other GPU/driver combinations and installer deployment remain untested. The earlier player smoke measured audio/time but did not check composited pixels; the new test specifically guards against this regression. See `TEST_REPORT_v0.14.2.txt` and `docs/DEV_LOG.md` for evidence/rollback details. Both CMD scripts retain their existing workflow.

## v0.14 music library, native playback and missing-file cleanup

Run `RUN-DEVELOPMENT.cmd` to install/check the portable playback runtime and start the app. `BUILD-WINDOWS.cmd` installs it before producing the installer/portable EXEs. The first setup needs internet access and Windows' built-in `tar.exe`; later runs reuse the downloaded runtime. `npm run setup:player` is also available directly. No system codec pack or file-association changes are made. The pinned x64 mpv build is verified against its published SHA-256; binaries are ignored by Git and copied into installer resources. Upstream retains a limited number of builds, so a future clean installation may need a deliberate release/hash update if that pinned asset is removed. Copyright/licence files and source/build references accompany the runtime under `resources/mpv`.

**Library cleanup:** every completed native incremental/full scan now removes indexed entries whose paths disappeared, including stale playlist, Home, hidden-file and ordering references. Source media are never deleted. Offline/unreadable folders and interrupted scans preserve existing entries; reconciliation waits for a complete traversal. Older scan checkpoints without complete membership information restart safely. Browser-folder scans follow the same completion rule. A scan sees a live filesystem, so changes during a scan may require the following sync to appear.

**Music:** the default Music view groups by artist. Switch to Albums, Genres or All songs; open a group to see its songs. Play these songs and Shuffle operate on the current filtered group/search. Search matches song titles, artists, albums, genres, paths and playlist membership. Create empty artist/album entries with **＋ Artist / album**, then assign songs through **right-click song → Edit music tags / artist / album / genre**. Use the existing menu to create playlists; opening a playable playlist now starts its ordered queue. Original tags/files are never modified.

Embedded artist/album/album-artist/genre/disc/track tags and artwork are read in the background, with a one-time tag refresh for older indexed songs. Manual library tags survive rescans and are included in JSON export/import along with created catalogue entries and playback settings. Unknown artists/albums/genres remain browseable rather than being guessed. **Find music metadata online** searches MusicBrainz by title and optional artist, displays possible recordings/albums/years and lets you choose. Searches are cached/coalesced and share a rate limiter with album-art searches. Existing automatic online-artwork preferences still apply; recording lookup is an explicit action. MusicBrainz data coverage and tag accuracy vary.

**Shared player:** music and local video play inside the desktop launcher through an embedded mpv surface. The fixed bottom bar supplies Launcher/Back, previous/next, play/pause, Stop, timeline/seek, volume/mute, audio/subtitle tracks, Show video, **＋ Queue**, and quality/buffer settings. Add individual files or whole music groups to the queue, remove entries or jump to a selected entry, shuffle upcoming items, or play a complete playlist. The queue advances automatically and is session-only; playlists remain saved. Launcher/Back hides the video surface and preserves playback/browsing; Stop ends playback. Home (including remote Home) stops the in-app player before returning, without Alt+F4 on the launcher. Remote OK toggles pause, left/right seek and up/down change volume. Website/DRM launchers retain their existing supported playback paths.

**Video/audio quality:** mpv uses its FFmpeg decoders and libplacebo/GPU renderer, attempts safe hardware decoding and falls back to software when appropriate. Local media are decoded directly, without a browser-only codec restriction or a quality-losing transcode. This is the selected free/open-source playback stack; external system codec packs are unnecessary for this path. Browser/PWA-only file playback remains limited by that browser's codecs.

Under **Menu → Playback quality & buffering**, set a read-ahead target of **0–300 seconds** (default 15). Cache is limited to **256 MiB ahead / 32 MiB behind** to protect memory use. Initial/rebuffer waiting is at most 30 seconds and may end earlier at EOF/cache limits; the requested duration is a target, not a promise. Higher values can help irregular reads but cannot fix a sustained bandwidth/decoder bottleneck. Decoding runs in a separate process, metadata is queued, renderer telemetry is throttled to five updates/second, and indexing retains batched writes to keep navigation responsive. No real-library speedup or 4K throughput is claimed without measurement.

The audio default follows Windows' preferred speaker layout. Select 5.1/7.1 with stereo fallback only for a compatible configured output, or explicitly choose stereo. Encoded HDMI passthrough is opt-in and receiver dependent. The bar reports **source channels and negotiated output channels separately**, cache time, decoder and dropped frames; a six-channel file downmixed to stereo is labelled accordingly. Channel telemetry is not a physical-speaker/Atmos certification, and no stereo upmix is labelled discrete surround. Verify Windows speaker layout, receiver support and per-speaker output on your hardware.

Verification: **75 automated tests**, full existing Electron regression smoke with incremental deletion/paused/resumed/unavailable-root cases, and a real mpv/renderer smoke covering artist grouping, genre search, manual-tag preservation, reference cleanup, queue addition/automatic advance to music, pause/seek and buffering changes. A synthetic six-channel FLAC video decoded as **6 source channels → 2 stereo output channels** on this test machine, with **0 reported dropped frames** in the short sample; physical surround was not measured. An unpacked Windows x64 build includes the runtime/notices. Actual 5.1/7.1 receivers, encoded passthrough/Atmos, HDR/4K/H.265 performance, large/network libraries, physical remote input and final installer deployment still need hardware checks. Native runtime version was `mpv v0.42.0-191-gd11ffba25`, FFmpeg `N-129157-g9ced9e345`. Test artifacts are in `.drm-tools/player-verification` and `.drm-tools/verification-v014`.

Playback references: [mpv manual](https://mpv.io/manual/master/), [Windows build/source recipes](https://github.com/zhongfly/mpv-winbuild), [MusicBrainz developer resources](https://musicbrainz.org/doc/Developer_Resources). Detailed verification and rollback notes are maintained in `docs/DEV_LOG.md` and `TEST_REPORT_v0.14.txt`.

## Mobile remote control — 21 November 2026

1. Restart the desktop launcher and open **Menu → Mobile remote control**. Set a four-digit PIN and enable remote control. It starts disabled until you enable it.
2. Keep the launcher and remote device on the same trusted local network. Open the displayed **Setup** address on the phone/tablet/laptop, download the local certificate, and compare its SHA-256 fingerprint against the launcher. Install and trust it using the device's certificate settings. This is a one-time trust step per device/certificate; no system trust changes are made automatically. iPhone/iPad requires installing the downloaded profile and enabling full trust under General → About → Certificate Trust Settings. Android requires installing a CA certificate in its security/credentials settings; some managed devices disallow user certificates. On laptops, import it as a trusted root.
3. Open the displayed **HTTPS Remote** address and enter the PIN. The remote remembers a random pairing token, not the PIN. Use the browser's **Install / Add to Home Screen** option. The in-page Install button appears where supported. A trusted HTTPS connection is required for PWA installation/service workers; bypassing a certificate warning is not a substitute for trusting it.
4. Use **Find active launchers** to discover other enabled instances via the connected launcher. Each instance requires its own certificate trust and PIN. Browser pages cannot directly scan arbitrary LAN addresses; the first launcher must be opened using its displayed address. **Connect by address** is available when multicast is blocked. Device isolation, guest Wi-Fi and firewall rules can prevent discovery/connections. Default ports: TCP 9292 (HTTPS), TCP 9291 (certificate setup), UDP 49292 (local discovery). Allow the launcher on Windows Private networks if prompted; do not forward these ports to the internet.

The remote has **Home, Back, arrows, OK**, and an optional **trackpad** with tap/click and two-finger scrolling. Launcher arrows use spatial focus navigation; Back closes an open panel or moves one Series level up. Embedded websites use browser history for Back. External browsers receive Alt+Left; other native apps receive Escape, so the exact Back behaviour depends on the app. External mouse/keyboard input targets the identified launched window. If Windows prevents focusing/input (for example an elevated app or a locked desktop), the remote reports the refusal rather than typing into an unrelated window.

Remote **Home sends Alt+F4 to the tracked external app**, waits for its window to close, and restores the running launcher at its previous location. It closes an embedded site internally; it does not send Alt+F4 to the launcher itself. Save confirmations remain active and can be completed before retrying Home. Tray/background behaviour follows the opened app's normal close settings. Remote permission authorises only the fixed navigation/mouse commands, not arbitrary text, shell execution, file access or desktop streaming.

Pairing survives browser reloads and launcher restarts. Clearing browser/site data, changing browser/origin (including a changed launcher IP), changing the PIN or revoking devices requires pairing again. Use the same remote address consistently. The PIN is salted and hashed; device credentials are random, stored only as hashes on the launcher, and have no automatic expiry. **Revoke all paired devices** or set a new PIN to remove access. Five incorrect/total pairing attempts per source in 15 minutes (20 across all sources) are allowed before temporary lockout; commands are rate-limited and cross-origin requests are denied. The four-digit PIN is intended for local pairing, not internet exposure.

Remote credentials, certificate/private key and settings live separately in the desktop profile's `remote-control/remote-settings.json`; they are not included in library exports. Keep that file private. Network address changes or certificate expiry require **Refresh certificate** and trusting the new certificate on each device. Certificates last one year. Disabling remote stops its servers/discovery. No new dependencies or runtime/DRM changes were made. Both Windows CMD scripts continue to work unchanged.

Verification: 72 automated tests; real TLS pairing/restart/revocation/origin/rate-limit tests; Chromium remote smoke at phone/tablet sizes with an installed service worker, saved pairing, trackpad/buttons and discovery of two enabled instances; disposable native windows with arrow input and Alt+F4; existing desktop regression smoke; unpacked x64 packaging. Native focus-transfer denial was reproduced and is handled visibly. Physical iOS/Android certificate trust, home-screen installation, real touch hardware, multi-PC firewall/network behaviour and streaming-player-specific controls still need device checks. Screenshots are under `.drm-tools/remote-verification`; tests do not use production profiles or launch installed services.

Technical references: [secure contexts and service workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API), [Windows input restrictions](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput), [foreground window restrictions](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-setforegroundwindow).

## Simple Windows scripts

Double-click `BUILD-WINDOWS.cmd` to install dependencies from the lockfile, run `npm run check`, and build the Windows x64 installer and portable EXE. It opens `dist` on success and stops on errors. Close the running development app before building so dependency files are not locked. The first build requires internet access for dependencies and packaging tools.

Double-click `RUN-DEVELOPMENT.cmd` to install dependencies if `node_modules` is missing and launch the app. Both scripts require Node.js/npm on PATH, work from their own folder, and keep the console open to show errors. Build output uses the version and settings in `package.json`; the scripts carry forward to future iterations and need changing only when the workflow changes. The build script reinstalls `node_modules`; neither script resets launcher settings or media.


## v0.13 grouped series on 20 November 2026

Open **Series** to browse **main show name → Series 1 / Series 2 / Series 3 → episodes**. Shows sort naturally by name, seasons numerically, and episodes by episode number. Episode cards lead with the number (for example, Episode 2 — The Arrival) instead of repeating a long filename that hides it. Use **All series** and the show-name back buttons to move up; in-session navigation keeps the scroll position for each level. The Home return button still returns to the same running launcher view.

The hierarchy is derived from existing files without changing their paths or IDs. Supported hints include S01E02, 1x02, named Series/Season and Episode patterns, and Season 1/Series 1 folders. Specials are season 0; unresolved season numbers remain under Other episodes. Release years keep remakes apart when available. Existing indexed files can appear immediately; a full rescan is not required. A video incorrectly identified as a show can be corrected through **right-click file → Edit series grouping**. This records the show title/year, season and episode, or allows the file to stay in Movies; rescans preserve these overrides. Ambiguous filenames cannot always be inferred correctly.

**Artwork & background** is available within a show or by right-clicking its main card. Automatic show lookup follows the existing **Appearance & colours → Automatically search online** setting. **Find artwork in online databases** runs an explicit search even when automatic lookup is off. TVmaze requires no key; TMDB uses the key already configured in Appearance. Searches combine providers where available, rank name/year matches, recognise original-language names from TMDB, prefer an exact year, and merge references to the same name/year across providers. Only one exact identity is applied automatically. Otherwise the card indicates available artwork choices, and the artwork editor opens a selection of posters, titles, years, providers and descriptions. You can refine the search title and first release year without renaming files. A provider failure does not discard useful results from the other provider.

A selected reference supplies the main poster and, where available, a backdrop and season posters. The backdrop falls back to the show poster, then a local episode image. Custom **main series icons** are fitted without cropping and remain separate from the reference/background; choosing a new online match does not replace a custom icon. Reference credits are shown in the Series controls. Online descriptions, image coverage and season posters depend on the source catalogue and its access conditions.

**Series display settings** controls the global background default. Backgrounds start at **12% opacity**, support **0–100%**, and can be turned off. Each show's artwork editor can inherit those defaults or override visibility/opacity. The background appears only while browsing that show's seasons/episodes; cards, text and controls stay fully opaque. At the top-level catalogue there is no single show background. The custom icon is not used to replace a separately selected online backdrop.

Series references/custom icons/background controls are stored as additive preferences; explicit grouping lives on the file record. IndexedDB schema remains version 1, and both types of setting are included in the existing JSON export/import. File IDs, playlists, Home pins, hidden media, original files and player launch controls are preserved. Settings writes now merge atomically so background artwork updates do not overwrite simultaneous user changes.

Verification: **60 automated tests** and the real Windows/Electron desktop smoke passed, including hierarchy navigation, episode playback routing (with a test handler), ambiguous choice selection, icon/background separation, opacity/off controls, reload and backup/import persistence, atomic preferences, and manual grouping across a simulated rescan. A live TVmaze lookup returned the intended show and **nine season posters**; TMDB success/failure paths were fixture-tested, not verified with a real user key. The unpacked Windows x64 packaging check uses `.drm-tools/verification-v013/build`; screenshots/results from the reusable desktop smoke remain under `.drm-tools/verification-v012`. Actual user libraries, unrecognised naming schemes, real episode-player playback, TMDB account access and installer installation still need manual checks.

The work is on `feature/series-seasons-artwork`; earlier uncommitted work was preserved and no commit was made automatically. `v0.12_to_v0.13.patch` records this step separately from earlier edits. For rollback, review it, run `git apply --reverse --check v0.12_to_v0.13.patch`, then apply the reverse patch only if the check succeeds. Keep user data and source media. Optional saved show preferences can remain dormant in the older version. Pre-change source copies are also under the ignored `.drm-tools/series-baseline`. Development notes are maintained in `docs/DEV_LOG.md`; a new DOCX is not claimed because the required renderer is unavailable.

Provider references: [TVmaze search, images and seasons](https://www.tvmaze.com/api), [TMDB show search](https://developer.themoviedb.org/reference/search-tv), [TMDB show images](https://developer.themoviedb.org/reference/tv-series-images).

## v0.12 changes on 20 November 2026

### Store apps and returning Home

Edit Spotify's shortcut, choose **Installed Store app (survives updates)** and select Spotify from the installed-app list. The launcher saves its registered App User Model ID rather than a path containing a package version. Existing WindowsApps EXE shortcuts are resolved at launch when exactly one registered app matches the package family; ambiguous/missing registrations require the picker. EXE and LNK shortcuts, arguments and working directories remain available. A normal EXE that exits within four seconds is treated as a possible handoff rather than immediately refocusing the launcher; startup failures with nonzero exit codes are reported.

**Menu → Home return button** sets the global screen edge and vertical position (0–100% of the available display height). The button is hidden until the pointer reaches the chosen edge at the configured height, or a finger touches the invisible 8-pixel edge zone. Touch reveals Home; tap Home separately to return. Each shortcut's editor can use that global setting, specify a custom position, or disable the button. One overlay is used at a time, on the display containing the pointer when the app is launched. Only the invisible edge activation zone intercepts input while collapsed. It retracts after leaving; the rest of the app remains interactive. The overlay uses the full display bounds and refreshes its non-activating top position so ordinary fullscreen windows can be covered without taking player focus. Home now requests a normal close of the opened app/file window before bringing the existing launcher forward, retaining its tab, search and scroll state. Embedded sites are closed inside the launcher. If the app displays a save/close confirmation, finish that confirmation and select Home again. The tracker identifies a launch by PID, executable, Store package, default file/protocol handler or filename in the player title; unrelated windows are not closed merely because they appear. If Windows cannot identify or close the target, the launcher reports this rather than force-killing processes. Closing a browser window also closes its tabs. Apps that minimise to the tray on Close may keep background processes; Home follows their normal close behaviour. Global Ctrl+Alt+H and Ctrl+Alt+X remain available. Exclusive fullscreen applications and Windows focus restrictions may prevent an overlay appearing above another app.

### Thumbnails and references

Photo/graphics extensions JPG, JPEG, PNG, WebP, GIF, BMP, TIF, TIFF, AVIF, HEIC, HEIF and ICO are discovered automatically and appear in **Photos** and **All files**. Preview support depends on Windows image handlers and the included FFmpeg decoder; unsupported or damaged files retain a fallback icon. The thumbnail represents the image itself, not an online reference.

Videos receive a locally generated frame in the background. Artwork priority is manual image/frame, embedded cover, confident online artwork, then local preview. Right-click a video → **Choose video frame…**, enter a time in seconds, select **Preview frame**, then **Use this frame**. Source files are not modified. The automatic default is 10 seconds, falling back to the first frame for a short video; an explicit timestamp that cannot be decoded reports an error. Previews are scaled while preserving aspect ratio, cached under Electron userData/thumbnail-cache using file path/size/modification time/requested timestamp, and reused. Decoding is serialised with a 20-second per-attempt deadline and bounded output size. Manually chosen thumbnails, file-type images and photos use contain scaling to fit the card without stretching or cropping. If online image loading fails, a cached local preview is used when available.

Online lookup remains optional under **Appearance & colours**. Movie searches still require your TMDB key; TV series can use TVmaze without a key. Searches remove episode/release suffixes and keep release year separate, with provider-request/result caching so episodes and album tracks can reuse references. Every queued item is processed, replacing the former first-20-item limit. Failed/empty matches are retried after a cooldown or with an explicit refresh. Right-click → **Find artwork online…** lets you correct the search title and year without renaming the file; **Media details** shows a matched title, year, description and source where available. Manual/embedded artwork takes precedence. Music continues to use MusicBrainz/Cover Art Archive. Ambiguous matches are not guessed.

TVmaze data is provided with attribution under CC BY-SA: https://www.tvmaze.com/api. This product uses TMDB but is not endorsed or certified by TMDB. FFmpeg is supplied through ffmpeg-static 5.3.0; the packaged dependency includes its binary README and licence notices.

### Indexing and hidden items

Native discovery stats up to 32 entries concurrently, preserves deterministic traversal/checkpoints and reports progress every 1,000 files. Index updates are committed in batches of 250 and preserve the latest manual choices when background work overlaps a scan. Embedded metadata, decoding and online searches run after discovery, so file listings do not wait for them. Artwork queue progress appears in the header. Existing library entries are also queued for missing local previews on startup. Incremental scans retain unchanged artwork; source changes invalidate generated results. Slow disks, network locations, corrupt media and provider response times still affect completion.

**Hidden items → Hidden files** restores media hidden from the library. **Hidden items → Hidden Shortcuts** lists shortcuts and playlists removed from Home; right-click → **Add to Home** restores them. The same screen is reachable through **Menu → Restore hidden shortcuts**. No separate hidden-shortcut list is required: existing saved shortcuts and Home pins recover previously removed entries automatically. **Delete shortcut** still removes the record.

### Verification and development

Run `npm run check` for syntax checks and 53 automated tests. `npm run test:desktop` uses synthetic media and an isolated profile under `.drm-tools/verification-v012`; it briefly displays the Home overlay, performs a public TVmaze sample lookup and lists registered apps but does not launch Spotify or modify the real library. It verifies distinct timestamp frames, photo previews, full/incremental discovery, renderer import, preservation of manual edits, hidden-shortcut restoration, fit styling, Store picker/settings and Home return. The synthetic local discovery benchmark is not a network-drive performance claim.

An unpacked Windows build completed in the isolated verification output, including the FFmpeg binary and notices. Final NSIS/portable installer installation, actual Spotify playback, Store updates over time, touch/remote input, large real libraries/network shares and overlays above exclusive fullscreen games remain manual checks. Production streaming/DRM behaviour was not changed or revalidated.

Development began with extensive pre-existing uncommitted v0.4–v0.11 work. Those files and settings were preserved. The new work is on **feature/store-apps-media-home**, with no automatic commit. Schema version remains 1; optional fields and preferences are additive. Backups include the Home button settings and media choices. Do not use a blanket Git restore/reset to roll back, as that would discard earlier uncommitted work; use your saved v0.11 source backup or reverse only this change's reviewed hunks. Source media and user profiles were not reset. The required DOCX renderer (LibreOffice) is unavailable; `docs/DEV_LOG.md` records this step for subsequent export.

References: [Microsoft app identities](https://learn.microsoft.com/en-us/windows/configuration/store/find-aumid), [Electron thumbnails](https://www.electronjs.org/docs/latest/api/native-image), [TMDB search](https://developer.themoviedb.org/reference/search-movie), [TVmaze API](https://www.tvmaze.com/api), [FFmpeg dependency](https://github.com/eugeneware/ffmpeg-static).

## Build Windows setup + portable executables

Prerequisites: Windows 10/11 x64, Node.js LTS, npm, Internet access for initial dependency download.

1. Extract the project ZIP to an ordinary writable folder.
2. Open that folder in VS Code.
3. Open Terminal > New Terminal, then run:

   ```powershell
   npm install
   npm run check
   npm start              # Run/test the native desktop application
   npm run build:windows
   ```

4. Look in `dist/` for:
   - `Real-Media-Launcher-Setup-0.9.0.exe`
   - `Real-Media-Launcher-Portable-0.9.0.exe`

Use `npm start` to test the native app before packaging. Windows builds are **not bundled** in the project ZIP; they are generated by the build command.

## Home Screen and context menus (v0.9)

- Home contains only pinned shortcuts, media and playlists. Media scans never automatically pin discovered files.
- Right-click an empty Home area to choose Manual, Alphabetical, Numerical or date sorting. There is no persistent sorting control or instruction panel on Home.
- Right-click a tile to pin/unpin, edit or delete as applicable. No three-dot buttons are displayed. On keyboard, select a tile and press Shift+F10 or the Menu key.
- Press and hold a tile for ~320 ms before dragging over the target tile and releasing. A floating preview follows the pointer. The order is saved in IndexedDB and backup exports.
- Click the magnifying-glass search icon to reveal search.
- Open Menu > Help & limitations and search within the Help articles to find detailed instructions.
- Note: On touch devices the draggable tile surface reserves touch gestures; scroll from the spaces between tiles. Keyboard operation remains possible.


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

Source JavaScript syntax and six automated main-process launch-mode tests passed locally. These tests use Electron API mocks, not a real browser engine. Automated on-Windows integration tests and real Windows executable packaging have **not** been performed in this environment. The Electron and electron-builder dependencies must be downloaded on a machine with npm registry access. Antivirus and SmartScreen may warn about unsigned executables. This is an unsigned development build, not a production code-signed release.

## Shortcut launch-mode quick test (v0.3)

1. Open `npm start`, add a shortcut for `https://example.org` and leave **Inside launcher** selected.
2. Select the tile. The site should open below the header in the existing, fullscreen Electron window with **← Home** visible.
3. Select **Home** (or `Ctrl+Alt+H`), edit the tile and choose **External normal**. Verify the default browser opens.
4. Change to **External full-screen** and verify Microsoft Edge opens in kiosk mode. Exit the Edge window using `Alt+F4` as permitted by Windows policies.
5. Confirm right-click inside an embedded page shows launcher Home / Settings / Exit.
6. Verify existing playlists, folders and preferences remain. For DRM sites such as Netflix, a separate streaming playback check is required.

**Upgrading:** This release does not delete or reset the Electron app's userData or IndexedDB database. Keep the `RealMediaLauncherData` folder alongside a portable edition when replacing the EXE. The app's origin and database name are unchanged from v0.2.

### Windows local applications and shortcuts (v0.4)
From **+ Add shortcut**, choose **Local Windows application / shortcut**, then **Browse…** for an `.exe` or `.lnk` file (or enter an absolute Windows path). For `.exe` programs you can enter **Arguments** and an optional **Start in** directory separately, as you would in Windows shortcut properties.

Example:
- Program: `C:\Program Files\Example Player\player.exe`
- Arguments: `--fullscreen --profile "Lounge Room"`
- Start in: `C:\Program Files\Example Player`

Do **not** surround the program path with quotes when using the separate fields. Arguments are parsed into an array and passed without a command shell. Quotes around argument values containing spaces are supported. Arguments must not repeat the program path.

`.lnk` shortcuts use the target, arguments, and working directory already saved in the Windows shortcut. They cannot receive extra arguments in Real Media Launcher v0.4. These shortcuts are not process-monitored and may not return the launcher to foreground when closed. For a monitored process, select the target `.exe` and set its arguments here instead. Native programs themselves decide whether full-screen arguments are supported.

This is a Windows Electron-only feature; ordinary browser/PWA mode cannot start local programs. Existing settings are not erased on upgrade.

## v0.5 — Local Windows application Window Mode

Edit a local application shortcut and choose **Window Mode**: Normal / Maximised / Full-screen / Kiosk. The target executable and command-line arguments remain separate. For Chrome installed apps such as `chrome_proxy.exe`, use **Full-screen** and remove `--start-fullscreen` from the arguments, for example:

- **Program:** `C:\Program Files\Google\Chrome\Application\chrome_proxy.exe`
- **Arguments:** `--profile-directory=Default --app-id=eppojlglocelodeimnohnlnionkobfln`
- **Window Mode:** `Full-screen (maximise then F11)`

The included PowerShell helper (`electron/window-mode.ps1`) snapshots visible top-level windows immediately before launch, waits for a new window belonging to the application, maximises it, and optionally sends F11 if Windows grants focus. It then monitors the window itself to restore the launcher when the window closes. Kiosk mode appends `--kiosk` for Chrome/Edge executables and also makes a best-effort F11 request. **Windows focus policies and individual applications can prevent full-screen requests.** In particular, Chrome PWA app windows may ignore F11 or kiosk switches. If Chrome reuses an existing window or the process has a different name, automatic detection may fail. The helper does not require elevation, but does rely on Windows PowerShell and user32.dll. The Windows executable and helper have not been run in this Linux environment.

## v0.6 — Scrollbar appearance
Scrollbar thumbs and tracks are hidden in the launcher and embedded sites. Scrolling itself remains available. Chrome, Chrome Proxy and Edge executable shortcuts receive `--hide-scrollbars` automatically. The flag is best-effort: it may be ignored for an already-running Chrome profile or installed PWA, and does not affect non-Chromium native programs or browser links opened through the system default browser. For reliable CSS control of a given webpage, choose **Inside launcher** where site DRM/login policies permit.

## v0.10 — Embedded metadata, online artwork, file-type icons

- **Menu → Refresh metadata & artwork** revisits previously indexed media. Native Windows edition uses the `music-metadata` package to read supported title, album, artist, year, and embedded artwork tags, without modifying files. Not all video containers or tag formats provide artwork/title information.
- Artwork order: **manually selected** image → **embedded** artwork → **confident online match** → **custom generic image for the file extension** → **generic extension glyph**. Right-click a library/media tile (or use Shift+F10 when focused) to change its thumbnail, restore automatic artwork, edit display title, or request an online lookup. Existing manual artwork is not overwritten during scanning.
- **Menu → Appearance & colours** now contains the file-type glyph editor, a file-type image picker, an **Add file type** field (with group assignment), and an optional online artwork checkbox. These settings apply to the media library and any pinned media tiles on Home; media files are never automatically pinned.
- Online matches are **disabled by default**. For films and series, enter your own [TMDB API key](https://www.themoviedb.org/settings/api) in Appearance. For music with tagged album and artist, the desktop helper uses MusicBrainz and Cover Art Archive. Only title/artist/album/year search metadata is sent, not filenames with full local paths or folder locations. TMDB API usage follows TMDB terms. This product uses the TMDB API but is not endorsed or certified by TMDB.
- Matching is conservative (normalised exact title and, where available, a compatible year). If no reliable result appears, the generic file-type artwork remains. Cover Art Archive items may have missing or unavailable images. Automatic lookup is limited to the first 20 newly indexed files per scan batch to avoid unrestricted calls. Individual lookup is available from the item's context menu.
- A TMDB API key is stored locally in IndexedDB but **excluded from exported JSON backups**. Re-enter it after restoring an export. Do not publish a source package containing credentials.
- Metadata reading and automated online lookups are currently available in the **Electron desktop edition**. The PWA retains the manual thumbnail picker, generic icons and metadata already saved in the index, but cannot invoke native metadata services or online providers. Online image URLs depend on connectivity, hosting policies and content-provider rights.
- Install dependencies with `npm install` before running. `music-metadata` is an additional runtime dependency. Build and run `npm run check`, then `npm run build:windows`. Real-world Windows launch, remote drive access, provider networking and playback require testing on the target computer.

### v0.11 hidden files and manual ordering
Right-click media in Movies / Series / Music / All files and choose **Hide from library**. The file stays indexed but disappears from regular sections, including Home. Choose **Hidden items** in the navigation to inspect or restore hidden records. Open Search and enable **Include hidden** to include them in searches outside Home. Hidden identities are saved across incremental and full indexing, and included in backups. If a file is moved or renamed its path-derived ID changes.

To reorder tiles, click and drag on desktop, or hold and drag on touchscreens. Reordering switches the current list to Manual ordering. Use the background right-click menu to apply other sorts. Changes persist through restarts.
