# TODO

## Multi-admin: "pending changes" is shared between firewalls

The flag that says saved changes still need applying is kept in `localStorage`
under one key for every instance:

- `apps/frontend/src/features/routing/stores/routingStore.ts` (gateways)
- `apps/frontend/src/features/routing/stores/staticRoutes.ts` (`10sense.routing.routes.pending`)

**Effect:** save a change on firewall A without applying, then connect to B. B
shows the pending bar; pressing Apply reconfigures B and clears the flag. Back
on A there is no bar, so A's changes stay unapplied without anyone knowing.

**Fix:** include the instance ID in the storage key when `multiMode` is on.
Check other features that persist per-firewall state in `localStorage` too.
