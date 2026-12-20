#!/bin/sh
# Stands in for core's latest.php: the fetched list's release, else the installed version.
cat /tmp/firmware.latest 2> /dev/null || echo 26.7.11
