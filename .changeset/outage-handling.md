---
'os-10sense': patch
---

The connection lost overlay now also appears when the firewall stops answering while a page is idle, for example in a browser tab that was in the background, and when saving, applying or a service action fails because of it. It also appears about a second sooner. Before, it stayed away until the page next loaded something.

Pages that refresh themselves no longer send a request while their last one is still waiting for the firewall. A page whose data the firewall cannot deliver (a 502, 503 or 504 while the firewall itself answers) now says so instead of loading forever. Turning on auto-refresh in the Unbound statistics loads them at once, and they are not refreshed while the browser tab is hidden.
