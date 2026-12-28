# Android TV audio feasibility and change record

28 December 2026. Baseline: 0.17.1, commit 3a5ad61. Iteration: 0.17.2. Status: isolated proof of concept tested; full launcher integration withheld on measured audio-path limits.

## Decision gates

The official Android TV image boots with WHPX and accepts six/eight-channel PCM AudioTracks, but its actual output mixer/HAL is stereo. Both diagnostic tests reached the Windows shared-engine loopback as two channels. The image exposes no AC-3/E-AC-3 decoder and reports no direct playback for the tested formats. This proof of concept does not meet the discrete-surround integration gate. Keep the runtime as an optional standalone lab; do not add it as a production streaming playback mode on this evidence.

The existing launcher, mpv player, website modes, profiles, settings, subtitle styling and remotes are preserved. Only required version labels/cache metadata advance for this iteration. The test PC's endpoint measurements do not contradict the user's already-working HDMI/receiver path on the dedicated media PC: the observed guest stereo boundary occurs before Windows or the receiver.

Before integration, establish all of: an official image boots with acceleration; a six/eight-channel diagnostic source retains its channel identities through the guest mixer and host endpoint; installation is offered by the service's official distribution channel; normal DRM playback succeeds; a particular service/title/language/plan supplies a multichannel source; and receiver/speaker verification agrees with the software measurements. Unknown and untested results remain explicit.

## Architecture reviewed before implementation

- The locked desktop runtime is stock Electron 37.10.3. Its Chromium renderer supplies the launcher and same-window website mode. External normal/full-screen tiles use the installed browser and its own persistent profile. No new browser flags, user-agent substitutions or media-capability overrides are proposed for production.
- The optional Windows streaming host is a separate C# WinForms process using installed Evergreen WebView2 and the pinned 1.0.4402.50 SDK. It has a persistent per-origin profile and a private launcher command pipe. Its existing decoder metadata is not an HDMI channel measurement.
- Local media is decoded by the pinned mpv/FFmpeg process, parented to a native window and controlled over a private named pipe. It uses WASAPI, bounded buffering, optional encoded passthrough and saved speaker layouts. Source audio parameters and output audio parameters are separate. Existing browser HTML media remains the browser fallback.
- Legacy castLabs/Widevine setup files exist, but the current package/start/release configuration uses stock Electron and does not invoke that old runtime installation/signing path. No CDM is copied, installed or modified for this investigation. EME support must be queried in each actual browser; WebView2, external Edge and Electron are distinct playback environments.

Reviewed files: package.json/package-lock.json; electron/main.cjs; electron/native-player.cjs; electron/streaming-host.cjs/cs; electron/drm.cjs; scripts/drm-tools.cjs, release-config.cjs and build-streaming-host.cjs; player-ui.js; docs/STREAMING-AUDIO.md.

## Browser compatibility testing

Device profiles may vary viewport, device pixel ratio, touch input and orientation on a local diagnostic page. They do not install Android, add an Android TV media stack, grant certification or add codecs/DRM. Chrome explicitly describes device mode as an approximation ([device-mode limitations](https://developer.chrome.com/docs/devtools/device-mode#limitations)).

The lab will query the real `canPlayType`, `MediaSource.isTypeSupported`, `MediaCapabilities.decodingInfo`, Web Audio destination channel limits and EME `requestMediaKeySystemAccess` results. Capability acceptance is kept separate from successful decoding and delivered output. No APIs are monkey-patched, no robustness result is fabricated and no licence session/content request is created. See [Media Capabilities](https://developer.mozilla.org/en-US/docs/Web/API/MediaCapabilities/decodingInfo) and [Electron's Widevine build requirement](https://github.com/electron/electron/blob/main/docs/tutorial/testing-widevine-cdm.md).

## Official virtual device and service distribution

Google's current stable repository lists Android TV API 36 x86_64 revision 4 and Google TV API 36 x86_64 revision 4. The inspected stable Windows emulator is 37.3.10. Use the official SDK packages and their published archive checksums, with an isolated SDK/AVD directory; never replace the release Android remote's SDK or signing files. Android TV and Google TV profiles are not synonymous with service certification. The image's installed Play Store/services and actual store eligibility must be checked after boot ([TV emulator setup](https://developer.android.com/training/tv/get-started/create), [AVD profiles](https://developer.android.com/studio/run/managing-avds)).

Windows Hypervisor Platform is the supported Windows acceleration route; the emulator's `-accel-check` is authoritative for this machine. Host firmware/WMI flags alone can be misleading when a hypervisor is already running ([acceleration](https://developer.android.com/studio/run/emulator-acceleration)). No Hyper-V/WHPX/security setting, driver or firmware is changed by the lab.

Install commercial TV apps only when offered in the guest's official store or directly supplied for this device by the publisher. No APK mirrors, extracted bundles, ARM translation hacks, certification changes or borrowed device identities. Netflix explicitly treats an absent/incompatible TV-store listing as unsupported ([Netflix TV guidance](https://help.netflix.com/en/node/47985)). Disney documents supported devices and Play Store installation ([Disney TV installation](https://help.disneyplus.com/article/disneyplus-android-tv)); Amazon lists service/device-specific features ([Prime Video device support](https://www.primevideo.com/help?nodeId=GK4GR2DKAKDK92H9)). Account/region/title/plan availability must be recorded during a separately supervised service test.

## Audio routing and measurement contract

Record these independently: fixture/source encoding and channels; decoder output; AudioTrack's requested/accepted format; actual routed AudioDeviceInfo/profile; guest AudioFlinger/HAL output; host WASAPI client/mix format; channel identities observed in host loopback; and physical HDMI receiver/speaker result. A six-channel AudioTrack can still be downmixed by the guest. Android's policy documentation explicitly describes downmixing for non-multichannel outputs ([audio policy](https://source.android.com/docs/core/audio/implement-policy)).

AudioTrack `isDirectPlaybackSupported` and AudioDeviceInfo/AudioProfile indicate route capabilities, not completed playback ([Android TV audio capabilities](https://developer.android.com/training/tv/playback/audio-capabilities)). Probe PCM stereo/5.1/7.1 and AC-3/E-AC-3 separately. Encoded passthrough also requires an IEC 61937-capable guest/host/endpoint path; a Windows decoder accepting E-AC-3 does not prove such a path. Do not decode/re-encode protected service audio outside its approved playback path.

WASAPI `GetMixFormat` and `IsFormatSupported` establish configured format/acceptance. Even format acceptance can involve processing/downmixing ([Windows device formats](https://learn.microsoft.com/en-us/windows/win32/coreaudio/device-formats), [format-support caveats](https://learn.microsoft.com/en-us/windows/win32/api/audioclient/nf-audioclient-iaudioclient-isformatsupported)). Shared-mode loopback measures the engine mix, not exclusive encoded HDMI or physical speakers ([loopback](https://learn.microsoft.com/en-us/windows/win32/coreaudio/loopback-recording)). A proposed capture-to-WASAPI bridge can route only app-owned or explicitly capturable content; Android allows source apps to restrict playback capture ([capture policy](https://developer.android.com/media/platform/av-capture)). It cannot be presumed to work for protected streaming apps.

## Compatibility matrix and measured results

The machine-readable evidence is docs/android-tv-audio-results.json. Measurements use disposable profiles, the unmodified official SDK image and app-owned diagnostic tones, not music or streaming content. No accounts, raw captured audio, device identifiers, keys or licence messages are included.

| Component | Observed capability or configuration | Tested result | Evidence limit |
| --- | --- | --- | --- |
| Electron 37.10.3 / Chromium 138.0.7204.251 | AAC stereo and FLAC six/eight channels accepted; AC-3/E-AC-3 rejected | 720p and 1080p layout profiles return identical results | Capability queries only; no service playback |
| Electron EME | Clear Key accepted; queried Widevine/PlayReady configurations rejected | Real API results, no CDM/robustness overrides | Does not test every possible EME configuration |
| Installed WebView2 / Edge 159 | AAC, AC-3, E-AC-3 and FLAC configurations accepted; queried Clear Key/Widevine/PlayReady accepted | Actual installed host, isolated persistent profile | Capability acceptance is not a completed protected playback session |
| Browser output destination | Both engines report configured/max Web Audio channels of two | Real destination properties | Not a physical HDMI or encoded-passthrough measurement |
| Official Android TV API 36 x86_64 revision 4 | Leanback true; emulator 37.3.10; WHPX operational | Cold boot recorded at about 66 seconds | Development virtual device, not service certification |
| Guest PCM 5.1 | Six source channels and six configured AudioTrack channels at 48 kHz | During playback, input mask 0x3f feeds a two-channel mixer/HAL; Windows loopback has two channels | Discrete 5.1 not delivered through this tested shared path |
| Guest PCM 7.1 | Eight source channels and eight configured AudioTrack channels at 48 kHz | During playback, input mask 0x63f feeds a two-channel mixer/HAL; Windows loopback has two channels | Discrete 7.1 not delivered through this tested shared path |
| Guest AC-3 / E-AC-3 | No matching MediaCodec decoders; direct playback queries false for two/six/eight channels | Actual guest queries | Encoded playback/passthrough not demonstrated; no licence or codec capability fabricated |
| Guest Widevine | Scheme present; normal securityLevel query returns L3 | Read-only MediaDrm query | No licence session or service entitlement/certification test |
| Windows default endpoint | 48 kHz, float32 stereo mix; exclusive PCM six/eight rejected | Seven active endpoints queried; shared queries for six/eight return a stereo closest format | Some nondefault exclusive formats are accepted; acceptance is not delivery and no default is changed |

Empty guest AudioDeviceInfo channel/encoding arrays are recorded as unspecified, not interpreted as zero-channel support. Direct-playback false does not mean ordinary mixed PCM is impossible: the diagnostic PCM AudioTracks actually play. AudioFlinger, rather than the requested track count, establishes the observed guest output width.

Host loopback observations each contain 720,000 frames over 15 seconds at 48 kHz. Both channels contain nonzero diagnostic activity. Peaks for the six-channel source are approximately 0.0000980/0.0000971; for the eight-channel source, 0.0000961/0.0000968. These low-level numerical observations are compatible with the user's unchanged volume/mute and guest gain settings. They are not six/eight discrete output channels or a speaker test. No raw loopback audio is retained.

## Official applications and service matrix

The guest contains Google Play Store and Google services. Opening the official Netflix TV listing intent reaches the Play Store sign-in screen. No Google/service account was entered, no commercial application was installed and no protected video was played. Public publisher listings were verified separately; a public listing does not establish eligibility on this guest.

| Service | Official distribution reviewed | Guest installation / playback | Incoming and delivered channels |
| --- | --- | --- | --- |
| Netflix TV | [Netflix publisher listing](https://play.google.com/store/apps/details?id=com.netflix.ninja) | Store opens; sign-in required; device eligibility and playback untested | Unknown; no surround claim |
| Prime Video TV | [Amazon publisher listing](https://play.google.com/store/apps/details?id=com.amazon.amazonvideo.livingroom) | Not installed; authenticated guest-store eligibility untested | Unknown; no surround claim |
| Disney+ | [Disney publisher listing](https://play.google.com/store/apps/details?id=com.disney.disneyplus) | Not installed; guest-store eligibility/TV delivery untested | Unknown; no surround claim |
| Apple TV | [Apple TV publisher listing](https://play.google.com/store/apps/details?id=com.apple.atve.androidtv.appletv) | Not installed; guest-store eligibility/playback untested | Unknown; no surround claim |

For any future approved service trial, record the exact installed official app/version, guest image, normal account/plan/region, title/language, actual source codec/channel metadata when legitimately exposed, routed formats and receiver/speaker evidence. Stop at unsupported-device or licence refusal. L3 alone neither grants certification nor proves every service must fail. The measured stereo guest route already prevents treating this stock runtime as a demonstrated surround solution, so account sign-in is not required to reach this phase's integration decision.

## Feasibility and next gate

Browser layout/device profiles are feasible as diagnostics and do not improve the real media stack. The optional standalone Android TV lab is feasible for official development testing. Production integration for genuine streaming surround is not justified by the tested runtime: the guest mixer discards channel separation before the host, and the tested guest lacks the requested encoded paths. A host virtual sound card or stereo upmixer cannot recover original discrete channels already mixed down.

A new guest audio HAL/emulator backend capable of preserving multichannel PCM would be a separate engineering effort requiring channel-isolation measurements, synchronisation/latency/drift testing, lifecycle/remote integration and a lawful distribution review. It still would not establish commercial-service certification, DRM acceptance or an available surround source. An Android playback-capture bridge additionally depends on each source application's capture policy and protected-path restrictions; it is not a general solution for arbitrary services. None of those changes is implemented here.

Before a production module, require: measured source-to-guest-to-host channel separation; an unmodified legitimate protected path; official app availability and successful normal playback for each claimed service; an independent receiver/speaker check; and reliable fallback/Home/Exit without changing existing profiles. The current player remains the production fallback throughout. This phase ends at the documented feasibility gate rather than adding a nonworking tile mode.

## Modifications, dependencies and rollback

Added labs/android-tv-audio/runtime.cjs and packages.json for explicit SDK consent, pinned official archive verification, isolated AVD startup/probing/stopping and refusal to control a differently named guest. Added AudioProbe.java/AndroidManifest.xml/build-probe.cjs for a separately signed, offline diagnostic APK. Added host-audio.ps1 for read-only WASAPI format queries and opt-in numerical loopback, browser-probe.cjs for unmodified local browser queries, README.md for reproduction, and make-report.py for this DOCX export. tests/android-tv-lab.test.cjs covers consent, invalid channel requests and exact owned-AVD identification, including the Windows console's doubled carriage-return response.

Dependencies: existing project Node/Electron, compiled WebView2 host, PowerShell/.NET and tar; existing Temurin JDK 17/API 35 Android build tools; the pinned optional emulator/platform-tools/TV image in packages.json; bundled Python 3.12.14 and python-docx 1.2.0 for DOCX generation. No production npm dependency changes. The user explicitly accepted the Android SDK terms for this test on 28 December 2026; the scoped local acceptance record stays ignored. No SDK licence is accepted merely by loading the app or running normal builds. Source packages are not redistributed in the app.

Verification: all project syntax checks and 188 tests pass, including three new consent/ownership/channel guards. The guest APK compiles to DEX, signs with a separate disposable lab identity and passes alignment/signature checks. Real browser, WASAPI, accelerated boot, silent capability, six/eight-channel diagnostic and official-store launch tests ran. An ownership check initially rejected the Windows console's extra carriage return safely; it was corrected with an exact-name regression test. A sequential stop/start initially encountered the still-closing console port; shutdown now waits for release without killing other processes. A restart then exposed a missing isolated emulator-preferences directory; startup now creates it before launch. Only the recorded lab SDK's owned child was terminated during that repair. Final restart cold-boots in about 34 seconds, the guest probe passes again and the owned guest shuts down normally. No production process was terminated.

No production runtime/module registration, menu/tile styling, schema or settings changes. Version:next advances once, 0.17.1 to 0.17.2, synchronising package/lock, app/menu/README labels and both worker caches. The existing Windows/development entry points are retained unchanged. No source media, shortcuts, profiles, subtitle options, pairing, certificates, receiver configuration or production signing keys are changed. SDK archives, AVD disks, test-only signing files and raw local evidence stay ignored. Reverse the reviewed lab/documentation/version hunks and stop/remove only the owned lab to roll back. Keep user data and published release assets.

The DOCX is generated using the bundled document Python and native paragraphs/tables/hyperlinks. This Windows bundle reports no LibreOffice renderer and Microsoft Word is absent; ZIP/XML/link/structure checks can be completed, but rendered pagination/visual verification cannot be claimed here. The Markdown and machine-readable results remain available for inspection.

## Publication and final state

Source 1c8d0017cab01601d863b46bd8f82e4c57a41951 was committed, pushed and integrated into main. The [all-platform workflow](https://github.com/Sebba1976/realmedia/actions/runs/52293610478) passed all five jobs on its first attempt. [Release 0.17.2](https://github.com/Sebba1976/realmedia/releases/tag/v0.17.2) is public Latest with the matching Windows installer/update manifest/blockmap, signed Android remote APK and unsigned iOS sideload IPA plus mobile checksums/build records. Independent anonymous downloads verify sizes, digests, source/version, original Android signer and the actual update-manifest route. The real electron-updater provider at 0.17.1 detects 0.17.2 and resolves its Windows installer.

No optional SDK/image or diagnostic signing key is bundled into those production packages. The lab is available separately in the repository. The final guest probe and normal shutdown pass, and no lab emulator process remains. No production installation or physical receiver/mobile-device test was performed. This publication record is a documentation-only update and does not advance the version or replace immutable release assets.
