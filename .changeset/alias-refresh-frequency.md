---
'os-10sense': patch
---

Changing the type of a firewall alias to one that isn't refreshed on a schedule, such as Network(s), now clears its refresh frequency, which OPNsense 26.7.12 would refuse. Host aliases no longer ask for authorization, which only applies to aliases fetched from a URL. Saving an alias that isn't fetched from a URL removes any authorization stored on it, so that one left from an earlier type no longer blocks the save.
