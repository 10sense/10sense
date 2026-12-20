#!/bin/sh
# Stands in for core's running.sh: "busy" while /tmp/firmware.busy exists.
if [ -f /tmp/firmware.busy ]; then echo busy; else echo ready; fi
