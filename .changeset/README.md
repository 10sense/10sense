# Changesets

Only `os-10sense` (the OPNsense plugin) is versioned here. Its version is the
plugin release version: `PLUGIN_VERSION` in `os-10sense/Makefile` and the
`v<version>` tag and GitHub release.

Add a changeset for each change that should ship:

    pnpm changeset

Below 1.0: `minor` for features and user-visible changes, `patch` for fixes.
Do not use `major`.

CI fails a pull request that changes `os-10sense/`, `apps/frontend/` or
`packages/` and adds no changeset. If the change needs no release entry, add an
empty one:

    pnpm changeset add --empty

To release: on each push to `main` with changesets pending, the **Version**
workflow opens or updates the Version PR, "os-10sense <version>" (branch
`changeset-release/main`). It bumps `os-10sense/package.json`, writes
`CHANGELOG.md` and the Makefile, and removes the changesets. Merging it starts
the **Release** workflow, which tags and publishes that version. See
`os-10sense/README.md`.
