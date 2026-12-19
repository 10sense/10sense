# Frontend layout

How code is laid out under `src/features/`. A feature is one top-level area of
the app (`settings`, `services`, `vpn`, ...). A submodule is one domain inside
a feature (`settings/backup`, `services/unbound`, `vpn/wireguard`, ...),
usually one section of the feature's navigation.

## The layout

```
features/<feature>/
  routes.ts  paths.ts  pages.ts   # wiring, at feature level only
  components/                     # used by two or more submodules
  stores/  composables/           # used by two or more submodules
  __tests__/                      # specs of the wiring and of cross-submodule behaviour
  <submodule>/
    components/  stores/  views/  composables/   # only the layers it has
    models.ts  fields.ts  <helper>.ts            # non-UI modules, flat
```

`features/services` is the reference: `services/unbound`, `services/monit`,
`services/kea/dhcpv4`.

## Rules

1. **A domain lives in one folder.** Its views, components, stores, models and
   specs all sit under `<feature>/<submodule>/`. Do not spread a domain over
   `components/<domain>`, `stores/<domain>` and `views/<domain>`.
2. **Shared within a feature goes up one level.** Code that two or more
   submodules use goes in the feature's own `components/`, `stores/` or
   `composables/`. Code used by one submodule stays in that submodule, even if
   it looks generic. Move it up when a second submodule needs it.
3. **Shared across features goes to `features/app`.** A feature does not import
   another feature's internals. The exceptions are a feature's wiring
   (`paths.ts`, `pages.ts`, `routes.ts`), which other features may import to
   link to it or register with it.
4. **Feature-level layer folders hold files, not domain folders.**
   `<feature>/components/` holds components and `__tests__/`, never
   `<feature>/components/<domain>/`.
5. **Layer folders are the same in every submodule.** Use `components/`,
   `stores/`, `views/` and `composables/`, and create only the ones that are
   needed. A view is a component that a route renders. A component that no route
   renders goes in `components/`.
6. **Specs sit beside the code they test.** `x/Foo.vue` is tested by
   `x/__tests__/Foo.spec.ts`. Moving a file means moving its spec as well.
7. **Wiring is feature level.** `routes.ts`, `paths.ts` and `pages.ts` live
   only at `<feature>/`, and each one covers every submodule of the feature.
8. **Submodules nest at most once.** For example, `services/kea` groups
   `ddns`, `dhcpv4` and `dhcpv6`, and holds what they share in its own
   `stores/` and `composables/`.

Cross-feature imports use the alias (`@/features/app/...`). Imports within a
feature are relative.

## Choosing this layout

| Scheme                                                                                | Verdict                                                                                                                           |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Layer-first (`components/`, `stores/`, `views/` at the top, grouped by domain inside) | Rejected. Each domain is split over three trees. This is how `settings` was laid out, and it is the problem this layout fixes.    |
| **Feature-first, layer folders in each submodule**                                    | **Chosen.** Most of the code already used it, it keeps a domain in one place, and it matches the per-submodule stores and models. |
| Feature-first, fully colocated (no layer folders)                                     | Rejected. It would rewrite every feature, and with 20–50 files per submodule it is harder to scan than layer folders.             |
| Hybrid (submodules plus a feature-shared `components/`)                               | This is the chosen scheme. Rule 2 decides what is shared.                                                                         |

## Exceptions

- **Single-domain features may be flat.** `routing`, `reporting`, `tools`,
  `dashboard`, `power`, `login` and `multiadmin` have the layer folders directly
  under the feature. Split a flat feature into submodules when it grows a
  second domain. `reporting` already holds four (health, insight, netflow,
  unbound), which makes it the next candidate.
- **`features/app`** is the shared kernel for the whole app. Rule 2 applies
  to it as well: code in `app` is used by two or more features, or by `app`
  itself (the shell). Code that only one feature uses moves into that
  feature. `app/components/` is grouped by concern, which rule 4 does not
  allow for features:
  - `shell/`: the frame around every page (top bar, rail, section drawer,
    system status, connection overlay). Only `app/views/AppShellLayout.vue`
    and other shell components use these.
  - `form/`, `table/`, `record/`, `filter/`, `panel/`, `log/` and
    `interfaces/`: building blocks for feature pages, grouped by what they
    build.
  - The top level holds the building blocks that fit no group.

  A composable that belongs to one concern may sit in that concern's folder,
  for example `table/useColumns.ts` or `form/useFieldState.ts`. General
  composables go in `app/composables/`.

- **`features/mock`** holds development-only mock pages and does not follow
  the layout.

## Status

Audit of December 2026.

| Feature                                                                      | State                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `services`, `settings`                                                       | Follow the layout. `settings` was migrated from the layer-first layout.                                                                                                                                                            |
| `vpn`                                                                        | Follows the layout. `recordSlices.ts`, `serviceSlices.ts` and `enabledStatus.ts` are feature-shared non-UI modules at feature level, which rule 2 allows.                                                                          |
| `interfaces`                                                                 | Partly. The overview and assignment domain (`OverviewView`, `AssignmentDetail`, `AssignmentForm`, `stores/assignment`, `stores/overview`, `assignmentForm.ts`) sits in the feature-level folders. It should move into a submodule. |
| `routing`, `reporting`, `tools`, `dashboard`, `power`, `login`, `multiadmin` | Flat, as an allowed exception.                                                                                                                                                                                                     |
| `mock`                                                                       | Exception.                                                                                                                                                                                                                         |

Imports that break rule 3. Each one should move the shared code to
`features/app`:

- `reporting/composables/usePolling`: used by `services/monit` and `services/ntpd`.
- `power/stores/instancePoller` and `power/components/BootStatusIndicator.vue`: used by `settings/backup` and `settings/updates`.
- `routing/gatewayStatus`: used by `dashboard`.
- `reporting/stores/insight`: used by `interfaces/hostwatch`.
