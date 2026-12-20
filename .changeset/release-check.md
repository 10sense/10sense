---
'os-10sense': minor
---

Top bar: a newer release of the installed series shows without an update check. When the app starts and the firewall has nothing to offer yet, it asks the firewall to refresh its release list, which the firewall otherwise refreshes only in an update check and once a day. The firewall fetches the list from its mirror at most every 6 hours, whoever asks, with OPNsense's own script and without a firmware lock.

New endpoint: `POST /api/tensense/firmware/release` (privilege: System: Firmware).
