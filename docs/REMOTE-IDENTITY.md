# Remote connection by launcher ID

Each app profile already has a persistent UUID in remote-control/remote-settings.json. Version 0.15.6 uses the full ID to advertise `rml-<ID without hyphens>.local` with multicast DNS. The name, HTTPS origin and phone pairing stay unchanged when DHCP assigns a new IPv4 address. The ID identifies a launcher; it does not replace PIN authentication.

## One-time setup

1. Open Mobile remote control on the PC. Note the Launcher ID, Permanent remote and Setup addresses.
2. For an existing installation, select Refresh certificate and Save and restart remote, leaving PIN and Revoke unchecked/blank. This explicitly creates a certificate covering the permanent name; existing device credentials and the ID are retained. New installations already include the name.
3. On the phone, open the Setup address, download/trust the local certificate and compare its fingerprint with the PC settings as before.
4. Open Permanent remote, enter the existing PIN and install/bookmark that page. Pairing once at this address is necessary because browsers keep IP-address and hostname credentials separate. Replace any installed shortcut tied to the old IP.

Once configured, open the permanent remote after restarting the PC. The phone resolves the same ID-derived name to the current address; no new PIN or certificate is needed merely because DHCP changed the IP. A PC may take a short time to start hosting or for the phone's DNS cache to expire (records last 30 seconds). Normal certificate expiry and explicit revocation still apply.

## Find by ID and fallback

Find launcher by ID is available above the controls, including in a cached offline remote. Enter the full UUID shown on the PC to open its permanent HTTPS address. A successfully paired remote remembers its ID and provides a permanent-address link. Tokens stay in their original origin and are never copied through URLs or sent to another origin. Forget this device clears the locally remembered ID and token and is available even before pairing.

The existing Find active launchers button uses the live connected PC as its discovery helper; it cannot search when that IP is unreachable. ID-based DNS lookup works without that old connection, through the phone's local resolver. It is not an Internet registry or a subnet scan.

The primary LAN IPv4 address is advertised, preferring physical adapters over virtual adapters. Both devices must be on the same multicast-capable LAN, with mDNS UDP 5353 and the existing remote HTTPS port (9292) permitted. If the router isolates clients, multicast is blocked, or the phone cannot resolve `.local`, use the current IP address shown on the PC. The app reports responder errors in remote settings; it does not change firewall policies or bypass certificate checks. Multiple profiles have distinct IDs; copying a profile also copies its identity, so do not run clones on the same LAN.

The implementation follows [Multicast DNS, RFC 6762](https://www.rfc-editor.org/info/rfc6762/), using the pinned [multicast-dns library](https://github.com/mafintosh/multicast-dns) for packet parsing and socket membership. Certificate verification, local-source checks, Host/Origin validation, PIN throttling and revocation remain enforced.

## Automatic interface updates

Starting with 0.15.8, the PWA checks its service worker every 30 seconds while visible, on reconnect, and when resumed. Installing a new launcher on the PC makes the matching remote code available. A complete replacement shell is cached before activation; activation reloads open same-origin remote windows once, including older pages without their own update listeners. Pairing credentials and ID remain in local storage. The phone interface returns to its initial view, but no stop/pause command is sent to the launcher.

Failed or offline updates retain the working worker and shell. Cache cleanup affects only prior remote shell caches. Pairing/control/status/mirror API calls always require the live PC and bypass caching. Background or suspended phones update when they become active again; the browser/OS may delay timers. An already-open pre-0.15.8 remote may require one close/reopen to bootstrap the first browser update check. No app reinstallation, browser-data clearing or new PIN is required merely to update the interface at the same origin.
