# Android remote APK and full-screen mirror

Version 0.16.7 includes the directly installable **Real Media Remote** Android app and full-screen mirror with a small close button at the top right. Matching APKs are now attached automatically to each complete [GitHub release](https://github.com/Sebba1976/realmedia/releases).

## Install and connect

1. Install the matching Windows Setup EXE from GitHub Releases on the launcher PC and keep Mobile remote control enabled.
2. Download `Real-Media-Remote-0.16.7.apk` from that release, or copy a verified local build from dist, to the Android phone/tablet. Open it, allow installation from that browser/file manager when Android asks, and install **Real Media Remote**. Android 8.0/API 26 or newer with Android System WebView is required. This is an APK, not a Play Store listing.
3. Connect the phone and PC to the same local network. Open the Android app and tap **Find active launchers**, or enter the name/address shown on the PC. **Living Room** maps to `http://rml-living-room.local:9291`; an IP such as `192.168.1.20` uses port 9291. Full HTTP/HTTPS addresses with explicit ports also work.
4. Select the launcher and enter its existing PIN in the remote page. The app retains its last address and private WebView pairing storage for subsequent launches. APK and browser/PWA storage are separate, so pair once inside the Android app.

The native connection screen and UDP launcher discovery are included in the APK and remain available without a live host. Android Back returns from controls to that screen, where a different host can be chosen. If the PC is unavailable during initial loading, the app returns there on a main-page network error. Within an already-loaded remote page, existing quiet retries/recovery continue to apply. A responding PC advertises its name and addresses over the existing local multicast discovery protocol. Router/client isolation can prevent multicast; the displayed name/IP fallback remains available.

## Full-screen mirror

Open the title menu and select **Mirror screen**. The mirror occupies the viewport and requests browser/native full-screen where supported. Its header and extra toolbar controls disappear, leaving a small **✕** button at the top right. Tap it to return to the main remote. Browser Escape/exit-full-screen and Android Back also provide an exit path.

The image fits without cropping; a portrait phone can show black letterboxing around a landscape PC image. Rotate the phone for a larger landscape view, or use existing pinch zoom/pan. Tap, two-finger scroll and multi-finger pinch remain supported. Closing resets zoom as before. Browsers that deny native full-screen still use the full available viewport; browser/OS bars may remain.

## Connections, privacy and updates

Use the PC's **Allow certificate-free local web remote** option and HTTP address for setup without installing a TLS certificate. HTTP is intended for the same trusted local network and is unencrypted. PIN pairing and bearer-token controls remain enforced by the launcher.

HTTPS remains available when its certificate is trusted by Android. The APK trusts system/user-installed certificate authorities and cancels invalid certificates; it does not bypass TLS errors ([Android WebViewClient documentation](https://developer.android.com/reference/android/webkit/WebViewClient#onReceivedSslError(android.webkit.WebView,android.webkit.SslErrorHandler,android.net.http.SslError))). Only local HTTP/HTTPS launcher addresses may navigate in its WebView. No JavaScript-to-native control bridge, file access or device-storage permission is enabled. Native discovery uses Internet, Wi-Fi state and Wi-Fi multicast permissions. It targets API 35; local-network permission rules depend on the platform and target API ([Android guidance](https://developer.android.com/privacy-and-security/local-network-permission)).

The PC serves the current remote page, so launcher UI updates reach the app through existing reload/version/service-worker behavior. Native connection/discovery changes require installing an updated APK. Keeping the same APK signing identity and package ID allows Android to update the app while retaining its private pairing/address data. Uninstalling the APK clears that app's stored pairing. The Windows library, shortcuts, certificates and other phone browsers are unaffected.

## Rebuild the APK

Run `BUILD-ANDROID.cmd` or:

```powershell
npm run build:android
```

The script downloads official Temurin JDK 17 and Google Android API 35/build-tools 35 into ignored `.drm-tools/android`, verifying published checksums before extraction. It uses `aapt2`, `javac`, D8, zipalign and apksigner without Android Studio/Gradle or desktop dependency changes. It compiles/runs the native Java address tests, signs the APK, verifies package/version/entry point/minimum SDK, alignment and v2/v3 signatures, and writes a `.sha256` file beside it. The version and increasing versionCode come directly from package.json. See [Android command-line build tools](https://developer.android.com/build/building-cmdline).

**Back up both private signing files securely:** `local-config/android-signing.p12` and `local-config/android-signing.json`. The JSON contains the keystore password. Both are ignored by Git and must never be added to a commit or release. Copy them securely to the second development PC before building updates there. Keep the signing identity for future APKs; if one file is missing the build refuses to replace an existing identity. A different signing key cannot update an already-installed APK without uninstalling it and losing that app's data. Tool caches and build intermediates can be recreated; the signing files cannot.

`BUILD-WINDOWS.cmd` and `RUN-DEVELOPMENT.cmd` remain the desktop entry points. From 0.16.7 the GitHub release workflow also builds and attaches the APK, checksum and build record automatically. It checks the signer against `android/signing-certificate.sha256`; a missing or different key fails rather than generating a replacement. To configure an owner's existing local signing files as encrypted repository secrets, run `node scripts/android-ci-signing.cjs --configure` while authenticated to GitHub CLI. See [release setup](UPDATES.md). Never commit or attach signing files or `.drm-tools` to releases.

## Verification and limitations

All 162 project checks pass. Browser smoke tests cover viewport and browser-native full-screen entry/exit, the close button, portrait/landscape layout, tap mapping, scrolling, pinch/pan, revocation and the previous stability behavior. Portrait/landscape captures were visually inspected. The Android source compiles to DEX and the APK passes Java address tests, v2/v3 signature verification, alignment, manifest identity/version and checksum checks. The Windows installer is built/guarded separately.

Physical Android installation, Android WebView/native full-screen callbacks, actual phone multicast reception, first-run dialogs and long-running phone use remain untested. No connected Android device or emulator was available for installation. APK distribution is through GitHub Releases; no Play Store publication is configured.
