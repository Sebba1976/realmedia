# iPhone/iPad remote for sideloading

Version 0.16.6 adds a native iOS remote built by the **iOS remote IPA** workflow on a GitHub Mac runner. This controls the Windows launcher; it does not install the desktop media hub on the phone.

## Get and install the IPA from Windows

1. Open [GitHub Releases](https://github.com/Sebba1976/realmedia/releases) and download the matching `Real-Media-Remote-0.16.7-unsigned.ipa`. Its SHA-256 checksum and build details are attached alongside it. Feature-branch/standalone test builds remain available under Actions → **iOS remote IPA** → **Real-Media-Remote-iOS** artifact.
2. Install a sideloading tool from its official source, such as [Sideloadly](https://sideloadly.io/), following its Windows Apple-driver/iTunes/iCloud prerequisites. Connect/unlock the iPhone or iPad and trust the computer when prompted.
3. Drop the IPA into the sideloading tool, select the device and sign in there with your own Apple account to sign/provision and install it. Do not send Apple passwords, verification codes, certificates or private keys through chat or commit them to this repository.
4. Follow iOS prompts to trust the developer under Settings → General → VPN & Device Management. Enable [Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device) if iOS requires it.
5. Open **Real Media Remote** and allow **Local Network** access. Select **Find active launchers** or enter the launcher's name/local HTTP address. Enter its existing PIN on the remote page.

The IPA is a real arm64 iPhone/iPad app bundle with an ad-hoc code seal for integrity, **not a device-provisioned installation signature**. Double-tapping it in Files cannot install it. The sideloading tool supplies your account/device signing and provisioning. With a free Apple account, development provisioning lasts seven days and needs refreshing; this is separate from the launcher's remote PIN or TLS certificate ([Apple account limits](https://developer.apple.com/help/account/basics/about-your-developer-account/)). Use the tool's supported refresh process rather than uninstalling the app each time. Keep the same account/bundle identity to retain local data where the tool supports it. No App Store/TestFlight publication is configured.

## Connect and use

- The native connection screen, saved address and Bonjour search are compiled into the app and available without a previous live PC connection.
- Install PC launcher **0.16.6 or newer** for Bonjour discovery. Manual name/IP connection also works with previous compatible remote hosts. DNS-SD advertises `_realmedia._tcp.local` with a friendly name, immutable host identity and HTTP/HTTPS port; it never includes PINs, tokens or certificates.
- **Living Room** uses `http://rml-living-room.local:9291`; an IP such as `192.168.1.20` uses HTTP port 9291. Use the full address shown on the PC for another port/protocol or a PC-name-only `.local` address. Both devices need the same non-isolated local network.
- The title menu includes **Choose launcher** to return to the native connection list. The usual navigation, play/pause, volume, trackpad, Home shortcuts and mirror controls come from the current launcher interface.
- Mirror uses the existing fitted/pinchable view and small top close button. The native shell removes status/navigation space while mirroring and supports portrait/landscape on iPhone/iPad. Close returns to controls.
- If a main page cannot load, the app returns to the native picker with recovery information. Brief API/frame interruptions inside the remote retain the existing quiet-retry behavior.

The app uses private persistent WKWebView storage. It needs one PIN pairing of its own; Android, Safari and installed-PWA storage are separate. Changing origin/IP/protocol can require pairing once at the new origin. PC data, existing pairing, media and browser profiles are not migrated or cleared. Uninstalling the iOS app removes that app's local pairing/address; refresh/install-over-existing preserves data according to the signing tool and identity used.

## HTTP, HTTPS and permissions

Use the PC's **Allow certificate-free local web remote** option for HTTP control on a trusted home LAN. The native app is already installed, so it does not need a browser service worker to be installable. HTTP remains unencrypted and PIN/token checks remain enforced. HTTPS uses normal iOS trust checking; invalid certificates are not accepted automatically. The native shell restricts top-level navigation to local HTTP(S) origins.

The app declares Local Network usage and its Bonjour type. Discovery uses NetServiceBrowser rather than raw multicast sockets, avoiding a restricted multicast entitlement ([Apple local network privacy](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy)). If denied, enable Local Network access for the app in Settings. The small JavaScript/native bridge is restricted to the current main-frame origin and only changes full-screen chrome or returns to host selection; it provides no device/PC command API or file access.

## Build again

The main release workflow builds a matching IPA on a Mac for every new version and attaches it, checksum and build record to the shared Windows/Android/iOS release. Publication waits for all platform builds and downloaded-asset checks. It uses Xcode's Swift/UIKit/WebKit/CoreGraphics tools, no third-party iOS dependencies and no Apple-account secrets. Native Swift address tests, arm64 device compilation, icons and code-seal/identity/structure checks remain required. Separate iOS feature-branch/dispatch builds use read-only repository permissions and upload Actions artifacts for review; they do not publish releases. Neither build signs into Apple or installs onto a phone.

On a Mac with Xcode and Node.js:

```sh
sh BUILD-IOS.command
```

Or run `npm run build:ios`. Windows cannot run Apple's Xcode SDK compiler; its command directs you to the GitHub Mac workflow. Build/version values come from package.json and version:next. `BUILD-WINDOWS.cmd`, `RUN-DEVELOPMENT.cmd` and Android build entry points remain available unchanged.

## Verification and rollback

The [successful Mac build](https://github.com/Sebba1976/realmedia/actions/runs/49806951787) compiled source `9653de7f2a726b92db7d0cb3c87528985151daf4` using iPhoneOS26.5.sdk. Native Swift address tests, device compilation, icon/identity/structure checks, ad-hoc code-seal verification and artifact upload passed. The downloaded artifact checksum/source/version were independently checked in Windows; its Mach-O header/load commands confirm an arm64 iOS device executable. Local project checks passed all 156 tests, and actual mDNS/Bonjour packet tests and the Windows installer guard passed.

The IPA is in `dist/Real-Media-Remote-0.16.6-unsigned.ipa`, with `.sha256` and `.build.json` sidecars. Its SHA-256 is `3efcd173e1f4f790f142eb18a2ea4ccb62c12859a2d60d182ee189ad2d6b575f`. Physical device installation, Apple-account signing, Wi-Fi permission handling, TLS trust and long-running phone use remain untested. These need the user's actual iPhone/iPad and signing account. No Apple account or device profile was supplied to the build.

To roll back, reinstall/re-sign a previous same-identity IPA using your signing tool while preserving the app's data where supported. Reverse only reviewed iOS/discovery/build/docs/version changes in source. Do not delete PC media/profiles or reset PIN/certificates for an app rollback. Existing manual/UUID/Android discovery is retained alongside Bonjour.
