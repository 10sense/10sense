# Changesets

Only `os-10sense` (the OPNsense plugin) is versioned here. Its version is the
plugin release version: `PLUGIN_VERSION` in `os-10sense/Makefile` and the
`v<version>` tag and GitHub release.

Add a changeset for each change that should ship:

    pnpm changeset

Below 1.0: `minor` for features and user-visible changes, `patch` for fixes.
Do not use `major`.

To release: run the **Version** workflow (bumps `os-10sense/package.json`,
`CHANGELOG.md` and the Makefile, and commits to `main`), then the **Release**
workflow with `release` checked. See `os-10sense/README.md`.
