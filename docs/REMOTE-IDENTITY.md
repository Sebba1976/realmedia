# Remote control, names and connection recovery

Version 0.16.2 keeps working controls compact and makes connection tools available before pairing and when the previous host is unreachable. The immutable launcher ID remains internal for identity checks; users can find the PC by a readable name.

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
- **Mirror screen**: existing live preview, tap, two-finger scroll, pinch zoom and pan, with a compact back/Home/reset toolbar.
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
