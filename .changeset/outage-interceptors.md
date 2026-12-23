---
'os-10sense': patch
---

Pages that refresh themselves no longer send a request while their last one is still waiting for the firewall. A page whose data the firewall cannot deliver (a 502, 503 or 504 while the firewall itself answers) now says so instead of loading forever. Turning on auto-refresh in the Unbound statistics loads them at once, and they are not refreshed while the browser tab is hidden.
