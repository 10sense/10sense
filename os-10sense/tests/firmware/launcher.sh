#!/bin/sh
# Stands in for core's firmware launcher.sh: logs its arguments to /tmp/firmware.log,
# fails while /tmp/firmware.fail exists, and "fetches" a release list naming
# the release in /tmp/firmware.release.
echo "$*" >> /tmp/firmware.log
[ -f /tmp/firmware.fail ] && exit 1
cp /tmp/firmware.release /tmp/firmware.latest 2> /dev/null
exit 0
