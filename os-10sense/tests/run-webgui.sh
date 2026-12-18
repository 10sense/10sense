#!/bin/sh
# Tests the lighttpd include file and webgui.sh against core's web GUI configuration in a
# lighttpd container. Uses the frontend staged by `pnpm build:plugin` when present.
# Usage: os-10sense/tests/run-webgui.sh [path to an opnsense/core checkout]
set -eu
repo=$(cd "$(dirname "$0")/../.." && pwd)
core=${1:-$repo/upstream/opnsense-core}
if [ ! -f "$core/src/etc/inc/plugins.inc.d/webgui.inc" ]; then
    echo "No opnsense/core checkout at $core" >&2
    exit 1
fi
docker build -q -t os-10sense-webgui-test "$repo/os-10sense/tests/webgui" >/dev/null
exec docker run --rm --network none \
    -v "$(cd "$core" && pwd)/src:/core:ro" \
    -v "$repo/os-10sense:/plugin:ro" \
    os-10sense-webgui-test sh /plugin/tests/webgui/in-container.sh
