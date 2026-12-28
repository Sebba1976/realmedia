# Optional Android TV audio lab

This standalone proof of concept is excluded from the shipping app. It adds no tile mode, settings migration, playback hook or automatic service installation. The existing player remains unchanged. Read [the feasibility/change record](../../docs/ANDROID-TV-FEASIBILITY.md) before attempting runtime integration.

## Dependencies and isolation

Windows x64, Node/Electron already installed in this project, existing verified Android API 35 build tools/JDK from `scripts/setup-android.cjs`, Windows PowerShell/.NET Framework and `tar.exe`. The browser probe also needs the existing compiled Windows streaming host. Official SDK emulator 37.3.10, platform-tools 37.0.3 and Android TV API 36 x86_64 image revision 4 are pinned in packages.json with Google's archive lengths/checksums and source URLs. Archives total approximately 1.36 GiB; allow at least 8 GiB of disk and 2 GiB guest RAM. No production npm dependency changes.

All downloaded SDK files, AVD disks, private diagnostic key, isolated browser profiles and raw local reports live in ignored `.drm-tools/android-tv-audio`. Never commit that directory. The guest diagnostic uses its own package/signing identity and has no network, microphone, storage or account permissions. It does not share signing keys or data with the Android remote APK.

## Reproduce

Run from the project root. These commands do not enable Windows features, install drivers, alter audio defaults/volume/mute, install commercial apps or log into accounts.

```powershell
# Real browser capability queries and read-only Windows endpoint formats.
node labs/android-tv-audio/browser-probe.cjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File labs/android-tv-audio/host-audio.ps1

# Compile the separate offline guest diagnostic using existing Android build tools.
node labs/android-tv-audio/build-probe.cjs

# Review https://developer.android.com/studio/terms before explicitly accepting.
node labs/android-tv-audio/runtime.cjs install --accept-sdk-license
node labs/android-tv-audio/runtime.cjs start
node labs/android-tv-audio/runtime.cjs probe

# Optional low-amplitude, channel-isolated diagnostic tones; no music or protected content.
node labs/android-tv-audio/runtime.cjs probe --play 6
node labs/android-tv-audio/runtime.cjs probe --play 8

# Stop only the AVD named RML_TV_Audio_Lab on emulator-5560.
node labs/android-tv-audio/runtime.cjs stop
```

The start command requires working WHPX acceleration and refuses an occupied console port. It never silently falls back to software CPU emulation or changes Windows security features. Its graphics renderer is software; CPU virtualisation uses the existing hypervisor. Emulator logs and the ownership record stay in the lab folder. If boot fails, inspect emulator.log and report the actual error before changing host settings.

The probe rejects other AVD identities, installs only its own APK, uses a fresh run token to reject stale reports, queries AudioTrack/AudioDeviceInfo/MediaCodecList and reads only standard MediaDrm support/security-level properties. It never reads unique DRM IDs, keys, certificates or licence traffic. AudioTrack/decoder acceptance is not delivery proof. Inspect guest AudioFlinger/policy output alongside host endpoint measurements.

For a shared-engine numerical loopback observation, run the following in a second terminal while playing only the diagnostic signal. Close or pause unrelated audio first. The capture includes all active shared streams, saves per-channel RMS/peaks only, and cannot establish protected/exclusive encoded or physical speaker delivery:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File labs/android-tv-audio/host-audio.ps1 -CaptureSeconds 15
```

Service tests require a separate supervised session: use the guest's official Play Store if present, install only publisher-offered compatible apps, record version/region/plan/title/language, and stop if unsupported or denied. Do not use third-party APK mirrors or alter certification, CDMs or licence checks. A normal MediaDrm security-level result is not service certification. No service playback is claimed from these probes.

## Reporting and rollback

The authoritative Markdown report and its DOCX export record modifications, dependencies, measured and untested results. `make-report.py` requires python-docx 1.2.0; use the bundled document runtime when available. Rendering requires bundled LibreOffice; absence must be stated rather than claiming visual verification.

Stop the owned guest before removing the lab. Reverse only this task's reviewed lab/documentation/version hunks. No launcher profiles, media, shortcuts, settings, remote pairing, certificates, private production signing files, receiver settings or published assets need to be removed. BUILD-WINDOWS.cmd and RUN-DEVELOPMENT.cmd are unchanged.
