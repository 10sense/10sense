#!/bin/sh
# Runs the API tests against OPNsense's real MVC code in a PHP container.
# Usage: os-10sense/tests/run.sh [path to an opnsense/core checkout]
set -eu
repo=$(cd "$(dirname "$0")/../.." && pwd)
# Default: upstream/core next to the main clone, also when run from a git worktree.
core=${1:-$(git -C "$repo" rev-parse --path-format=absolute --git-common-dir)/../../upstream/core}
if [ ! -d "$core/src/opnsense/mvc" ]; then
    echo "No opnsense/core checkout at $core" >&2
    exit 1
fi
docker build -q -t os-10sense-test "$repo/os-10sense/tests" >/dev/null
exec docker run --rm --network none \
    -v "$(cd "$core" && pwd)/src/opnsense:/core:ro" \
    -v "$(cd "$core" && pwd)/contrib:/core-contrib:ro" \
    -v "$repo/os-10sense:/plugin:ro" \
    -v "$repo/packages/shared/i18n/locales/app/en.json:/catalog.json:ro" \
    os-10sense-test sh /plugin/tests/in-container.sh
