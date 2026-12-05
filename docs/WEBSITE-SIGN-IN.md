# Website sign-in and full-screen windows

The former website External full-screen mode invoked Edge kiosk. Microsoft documents that [both Edge kiosk experiences use InPrivate](https://learn.microsoft.com/en-us/deployedge/microsoft-edge-configure-kiosk-mode), which discards site login data when its session ends. Prime Video was configured to use this mode.

Version 0.16.1 retains the saved `fullscreen` mode but starts a normal Edge window with `--new-window --start-fullscreen`. No kiosk, InPrivate, guest, temporary-profile or cookie-clearing switches are added. Edge manages its own existing normal-profile sign-in storage. The Windows helper can maximise/F11 a newly identified window if Edge ignores its startup request; monitor-bound checks avoid F11 toggling an already-full-screen window off. F11 fallback is best effort if Windows refuses focus; use F11 manually in that case. The helper is unpacked outside ASAR and required by the package verification gate.

## After updating

1. Keep the Prime Video tile's Website launch mode as External full-screen.
2. Open it and sign in again once, choosing the site's stay-signed-in option if offered. The previous kiosk session cannot supply a saved login.
3. Return Home normally and launch it again. The normal Edge profile can retain the site's cookies and local storage across browser restarts.

This does not guarantee an indefinitely valid Amazon session: service expiry, account security checks, browser clear-on-close settings or administrator policies can require authentication again. The launcher does not override those rules or transfer cookies/passwords between profiles. Sign-in in Chrome/default-browser mode, Edge full-screen and Inside launcher is separate; the existing embedded `persist:streaming-sites` partition is unchanged. Native installed apps are unchanged. Explicit native-app Edge Kiosk mode remains disposable; use normal/full-screen mode when login retention is needed.

The synthetic verification uses a local HTTP site, disposable Edge user-data directory and persistent cookie/local storage. It measures actual full-screen viewport size, closes the tracked test window normally, waits for the browser process to exit and verifies saved state after restart. It does not open Amazon, access personal browser data, certify Prime Video playback or test an actual Amazon login. Existing Home, save-confirmation and emergency Exit behavior are preserved.
