---
'os-10sense': patch
---

Top bar: a notification shows when the firewall has updates or a new major release to install, and links to the update details. When only a newer release is known, which the last update check has not found yet, or when no update check has run since the firewall started, it shows with its own icon. Following it opens Settings > Updates > Status and checks for updates there, unless a firmware job is running. The firewall's update status is read every 15 minutes while the tab is visible, after a firmware job ends and after a reboot; the app itself never checks for updates in the background.

The system status dot in the top bar is no longer cut off at the edge of its button.
