---
'os-10sense': patch
---

Strict security: saving a setting no longer fails with an unhandled error when the pending-changes file cannot be opened, and then stores nothing that would never be applied. The 10sense configd actions are limited to the `wheel` and `wwwonly` groups.
