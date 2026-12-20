# Streaming audio and Windows control — 0.16.9

The existing Sony HDMI surround path is already proven by native playback. This change addresses application playback and control; it does not alter the receiver or native player's working audio settings.

## Use the Windows streaming player

1. Install/build 0.16.9 on Windows.
2. Edit a website tile and set **Website launch mode → Windows streaming player (WebView2; experimental)**.
3. Open the tile and sign in once in that playback surface. It has a separate, persistent profile from Edge, Electron and other site origins.
4. Select the service's surround track where offered. Use the remote as usual; Home closes this owned playback window and returns to the launcher.

Existing tiles are not switched automatically. To return to previous behavior, select their previous launch mode. Existing sign-ins in those browsers remain separate. Normal website expiry/privacy rules still apply to stored sessions.

The host uses Microsoft's installed Evergreen WebView2 runtime. If it cannot start, its error identifies the runtime requirement; the existing External full-screen mode remains available. It does not bypass DRM, replace service scripts, change manifests or convert stereo into discrete 5.1. There is no new certificate installation step for the playback host.

## What has actually been verified

- The shipping host compiled with the pinned Microsoft SDK and is included in the Windows installer, with source/resource hashes checked by the publication gate.
- A generated, silent E-AC-3 (Dolby Digital Plus) six-channel sample played to completion. Browser decoder metadata reported E-AC-3 and six channels. This establishes decoding support in the tested WebView2 runtime.
- Private remote key input, mirror taps, normal closure and a disposable persistent cookie/localStorage profile all passed against the real host.
- Windows accessibility grid arrows, Enter activation and text editing now pass with the repaired foreground handling.

These checks do **not** establish that Apple TV, Prime Video or Disney+ supply a discrete surround track to this host, nor that six channels reach physical speakers. Paid-service playback and HDMI output remain unmeasured. Codec availability alone cannot make a service offer an absent track. Earlier WebView2 work was only a lab prototype and was not shipped in 0.16.8.

After a host reports an audio format, `<launcher user data>/streaming-webview/last-audio.json` contains the last reported decoder channel count/codec/layout. It can represent an advert or earlier item and is not an HDMI output measurement. It records no account details, content URLs, cookies or licence traffic. A six-channel report is distinct from proof of physical 5.1 output; a stereo report is not presented as surround.

## Spotify control

Spotify and other single-instance apps can reuse existing windows and be refused foreground activation when input arrives from a phone. The native helper now handles that focus transition while keeping input pinned to the tracked process and window. Disabled/tiny helper windows are skipped. Focus refusal, disappeared window and input blocking now have separate messages instead of the generic DENIED error.

Existing Spotify shortcuts and account data are preserved. This is a Windows window-control repair; it does not access Spotify credentials or change playback quality/account settings.

## Reproduce the checks and builds

```powershell
npm run check
node tests/tv-navigation-smoke.cjs
node scripts/build-streaming-host.cjs
node tests/streaming-host-smoke.cjs
```

Run the native smoke checks sequentially on a Windows desktop; they create disposable visible test surfaces. The audio fixture is silent and uses no service account. Generated tooling/fixtures stay ignored.

`RUN-DEVELOPMENT.cmd` / `npm start` compiles the helper before Electron starts. `BUILD-WINDOWS.cmd` and release builds compile it through the packaging hook. The official SDK archive is version/checksum pinned; no global SDK install or npm dependency change is required. iOS/Android remotes retain the same control API. The existing main-branch release workflow builds and verifies Windows/APK/IPA together before publishing.

Rollback by restoring the tile's previous mode or reinstalling the preceding desktop version without clearing launcher data. Preserve browser profiles and Android signing backups. No media, pairing or credential migration is required.
