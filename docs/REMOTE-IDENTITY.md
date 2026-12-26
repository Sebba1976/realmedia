# Remote control, names and connection recovery

## Subtitles in 0.17.0

Tap the device title, then **Subtitles** to choose a language/track or **Subtitles off** for the current video in the launcher's native player. Successful selection returns to remote controls and keeps the TV controls hidden. **Refresh subtitles** updates the list after a file change; stale choices are rejected. When no local video is playing, a short explanation is shown. External streaming apps keep their own subtitle controls. Existing PIN/pairing and the saved start-with-subtitles-off preference are unchanged. With the on-screen Audio and subtitles list already open, remote arrows/OK select a track and Back closes the list; normal playback keys resume once it closes.

Version 0.16.8 keeps working controls compact and makes connection tools available before pairing and when the previous host is unreachable. The immutable launcher ID remains internal for identity checks; users can find the PC by a readable name. The [Android APK guide](ANDROID-REMOTE.md) covers native installation and offline launcher discovery.

## Mousepad, display modes and TV navigation

Open Mouse / trackpad to use its dedicated Scroll up and Scroll down buttons beside the pad. One press sends one wheel step; two-finger scrolling remains available. Play/pause uses an inline SVG, so the phone's emoji/font renderer cannot change its artwork.

Tap the launcher name at the top to open the remote menu. Display mode offers Dark, Light, E-ink high contrast colour and E-ink high contrast monochrome. E-ink modes use white backgrounds, black text/borders, clear focus outlines and no interface animations; monochrome also removes colour from shortcut artwork and the header icon. Colour mode retains artwork colours. These palettes apply to remote chrome, connection tools and shortcut tiles; live mirror pixels and the PC theme are unchanged. The selected mode is saved on that remote browser/WebView origin and is available offline. Changing it does not re-pair the device.

App arrow navigation defaults to TV items. On Windows it uses the app's accessible control geometry to move focus left/right/up/down between buttons, links and other focusable items. OK remains native Enter. Off-screen targets are scrolled into view when they expose a scroll-item pattern. Text editing, native list selection and playback sliders retain normal keys. No compatible neighbour/provider, a slow query or switching to App keys uses the original arrow keys. This applies to tracked external app windows and embedded official website views; the existing local video arrow/volume/seek and launcher navigation paths remain.

This uses [Microsoft UI Automation](https://learn.microsoft.com/en-us/windows/win32/winauto/uiauto-controltypesoverview), without modifying streaming-player scripts, browser profiles or DRM. Apps must expose suitable accessible controls and draw their focus indicator. It does not replace a desktop service with its Google TV application. Actual Netflix, Apple TV and Prime browsing/playback, physical phone rendering and e-ink panel refresh behaviour require device testing. A Windows fixture verifies control discovery and directional geometry; this development session denies foreground activation, so the interactive focus/Enter smoke could not pass here. Run `node tests/tv-navigation-smoke.cjs` on an interactive Windows desktop; `--read-only` checks provider discovery/geometry without foreground input.

Android and iOS wrappers load these same controls from the updated launcher. The existing release workflow builds both mobile packages when the new version is committed/pushed to main; installing a desktop build locally does not publish a release. Pairing, host names and certificate settings are retained.

## Stable controls and quiet reconnection

A brief failed heartbeat, control request or mirror frame no longer switches the phone to setup or closes its current view. The remote retries health checks quietly, using an eight-second request deadline rather than a short discovery deadline for its active host. After identity is verified, a normal heartbeat needs only one authenticated status request. A successful response cancels obsolete automatic searches/retries. Returning from phone sleep starts a fresh check without counting the suspended interval as a new failure.

Recovery setup appears after at least three failed health checks spanning at least 12 seconds. It hides again automatically when the original host responds, unless you explicitly opened connection settings. Invalid/revoked pairing or a different launcher identity still disables control immediately. Static IP settings do not prevent UI errors caused by a missed request or command contention; no network setting changes are required for this fix.

Commands are serialized in a bounded queue to avoid overlapping native input. Busy/rate-limit replies and PC save/close confirmations appear as brief notices over the existing screen. Failed commands with uncertain delivery are never retried automatically, and queued commands from before a transport failure, Forget or revocation are discarded. This avoids replaying clicks or toggling play/pause twice after reconnection. Mirror frames have a bounded timeout and retry while retaining the view.

Discovery never navigates to a different IP/name/protocol automatically. Select a found address explicitly when needed. This prevents a late search from moving a working session to another browser origin with different certificate/pairing storage. Name resolution at the same saved hostname continues to follow its current IP as before. No saved pairing, PIN, certificate, name, library or shortcut migration is needed.

## Set up a readable launcher name

1. On the PC open Menu → Mobile remote control.
2. Enable the remote. Tick **Use Custom Name**, enter a unique name such as **Living Room**, and set a four-digit PIN if this is the first setup. Leave PIN blank to retain an existing PIN.
3. Leave **Allow certificate-free local web remote** enabled for simple home-network use. Save and restart the remote.
4. On the phone open **Remote (no certificate)** as shown on the PC, for example `http://rml-living-room.local:9291`. Enter the PIN. Bookmark it or use Add to Home Screen where the browser offers it.

Untick **Use Custom Name** to display and discover the actual PC network name, for example `http://media-pc.local:9291`. Remote settings show the selected address and IP fallbacks. Renaming preserves the UUID, existing PIN, paired-device credentials, library and app settings.

Names contain 1–48 characters and must include letters or numbers. Spaces/punctuation become hyphens in the DNS alias; ordinary accents are removed, so **Living Room** becomes `rml-living-room.local`. Use distinct names for multiple launchers. A conflicting alias is reported on the PC and stops being advertised, while the unique ID address is retained. Choose another name. Names are discovery labels, not passwords.

## Controls and the title menu

The header shows the custom name, or PC name when custom naming is off. Tap the title for the remote menu. The separate hamburger continues to open the PC launcher's menu.

- **Remote controls**: Home, Back, direction arrows/OK, volume down/up, play/pause and mouse/trackpad. Setup details and the old Connected message stay hidden while working.
- **Shortcuts**: responsive copies of existing pinned Home items, including names, images, colors, tile styling and Home ordering/sort. Selecting an item launches it using its existing settings and returns the phone to controls. The small back arrow returns without selecting. Existing PC save/close confirmations take priority.
- **Mirror screen**: full-viewport/native full-screen preview with a small top-right close button. Tap, two-finger scroll, pinch zoom and pan remain; closing resets zoom and returns to controls. Browser exit-full-screen and Android Back also provide an exit path. Fitted landscape imagery can have letterboxing in portrait orientation.
- **Connection & find launchers**: search, saved address, PIN pairing and connection information. Shown automatically when disconnected.
- **Forget this device**: removes this origin's pairing token and selected launcher. Remembered discovery addresses remain for recovery. Revoke all paired devices on the PC removes access everywhere.

Volume/play controls address the launcher's loaded native player first. Otherwise they send Windows media keys for the system/active media session. External apps must support Windows media controls; no streaming website or DRM script is modified.

## Recovery when an IP address changes

The launcher advertises the friendly/PC name and its original UUID-derived `rml-<UUID without hyphens>.local` name using multicast DNS. Records last 30 seconds; the responder refreshes addresses when the preferred LAN IPv4 changes. Save the named address instead of an IP address so resolution can follow DHCP without changing browser origin.

**Find active launchers** is outside the paired controls and does not need the old PC's control API or a pairing token. It probes remembered local names/addresses and the name entered by the user. A responding PC can supply its live peer list. This works from an already-open page and the installed HTTPS remote's cached shell while the old host is down. For a never-encountered PC, enter its name or current address.

Browser JavaScript cannot enumerate arbitrary LAN multicast devices. This is remembered/name-based discovery, not a promise to list every unknown PC. Both devices need the same non-isolated LAN, `.local` resolution, and local-network permission when requested ([Chrome local network access guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)). If multicast is blocked, use the IP fallback. No firewall policy is changed automatically.

Public recovery requests return identity/address metadata only and omit credentials. Pairing and control, shortcuts and screen APIs require the PIN-issued random token and correct local origin. The saved UUID is checked before using a token at the current address; a different PC needs Forget this device and fresh pairing. Tokens never move through URLs or across origins. Moving from an old IP/HTTP/renamed hostname to a different origin can therefore require one PIN pairing at the new address.

## Certificate-free web remote versus installed offline PWA

The HTTP remote needs no certificate installation and keeps PIN/token checks for trusted home LAN use. HTTP is unencrypted; a device able to intercept that network can read traffic. Disable certificate-free access if encrypted transport is required. Do not forward remote ports to the Internet.

Full offline PWA installation/caching requires a secure browser context. A PIN does not change that browser rule ([MDN Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)). A plain LAN HTTP bookmark cannot cold-start a cached recovery interface with its host absent, although its already-open page can offer recovery. A certificate-free, fully installed offline PWA would require a trusted HTTPS hosting/relay design. No external service/account is created by this iteration.

For the existing installed PWA, expand **Advanced HTTPS / installed PWA** on the PC. HTTPS port 9292, certificate download and the unique ID address remain supported. Existing certificates are preserved. A newly selected friendly/PC HTTPS name may require an explicit certificate refresh; compare its fingerprint and trust the replacement on the phone. Download `/certificate.crt` from an HTTP setup/IP address. Certificate refresh requires renewed trust, whereas ordinary discovery/renaming does not revoke credentials. TLS trust, local-network permission and mixed-content rules still apply when searching other origins.

## Automatic remote interface updates

The installed HTTPS PWA checks its worker every 30 seconds while visible, on reconnect and when resumed. It caches a complete new shell before activation and reloads same-origin windows once. Pairing and names remain in local storage. Failed/offline updates retain the previous working shell. Only static interface assets are cached; pairing, commands, shortcuts and mirror frames require a live PC.

The certificate-free HTTP page compares the host's interface version on its ten-second visible heartbeat and reloads when different. A newly opened bookmark loads current files. Suspended phones check when active. Interface reloads do not pause/stop PC playback. Already-installed older remotes may need one close/reopen for the first update.

## Verification and limits

Run `npm run check`, `node tests/remote-smoke.cjs`, `node tests/remote-navigation-smoke.cjs`, `node tests/remote-identity-smoke.cjs`, and `node tests/remote-pwa-update-smoke.cjs`. Disposable profiles/servers verify real LAN HTTP without TLS trust, cached recovery with the old host stopped, media routing, Home art/selection, mirror gestures, mDNS address changes and safe PWA replacement. TLS overrides are confined to disposable tests, never production.

Physical iPhone/Android installation, actual router/DHCP cycles, device-specific `.local` behavior and third-party media-key handling remain device checks. Library/media, shortcuts, branding and release identity are preserved. `BUILD-WINDOWS.cmd` and `RUN-DEVELOPMENT.cmd` remain normal project entry points.
