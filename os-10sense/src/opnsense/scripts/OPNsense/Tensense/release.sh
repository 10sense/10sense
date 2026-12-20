#!/bin/sh

# Refreshes the release list (upstream's changelog feed) that core/firmware/status
# reads its product_latest from, for the os-10sense plugin. Run by configd
# ("10sense firmware release"). It fetches with upstream's own script, as its
# daily cron job and the update check do, but at most once in MAX_AGE:
#
#   {"result": "fetched", "latest": "26.7.12"}   the list was fetched now
#   {"result": "fresh", ...}                     fetched less than MAX_AGE ago, nothing sent
#   {"result": "busy", ...}                      another refresh, or a firmware job, is running
#   {"result": "failed", ...}                    the fetch failed; the next call tries again
#
# "latest" is what latest.php makes of the list: the newest release of the
# installed series, or the installed version. Always exits 0.

FIRMWARE=/usr/local/opnsense/scripts/firmware
FLOCK=/usr/local/bin/flock
LOCK=/tmp/10sense_release.lock
# in /tmp, so the first call after a reboot fetches. Not the mtime of changelog.txz:
# "fetch -m" gives that file the mirror's mtime.
STAMP=/tmp/10sense_release.stamp
MAX_AGE=360 # minutes

answer()
{
	LATEST=$(${FIRMWARE}/latest.php 2> /dev/null | tr -cd 'A-Za-z0-9._-')
	echo "{\"result\": \"${1}\", \"latest\": \"${LATEST}\"}"
}

(
	# one refresh at a time, whatever the number of tabs and users
	if ! ${FLOCK} -n 9; then
		answer busy
		exit 0
	fi
	# a firmware job may be fetching the list itself, and a second extract into
	# the same directory would race with it. A job that starts after this check
	# does race with the fetch below; holding the firmware lock instead would
	# make that job fail to start.
	if [ "$(${FIRMWARE}/running.sh)" = "busy" ]; then
		answer busy
		exit 0
	fi
	if [ -n "$(find "${STAMP}" -mmin -${MAX_AGE} 2> /dev/null)" ]; then
		answer fresh
		exit 0
	fi
	# -S passes the fetch's exit code on (without it launcher.sh always exits 0),
	# -u runs it without the firmware lock, as configd's "firmware changelog fetch"
	if ${FIRMWARE}/launcher.sh -S -u changelog fetch > /dev/null 2>&1; then
		touch "${STAMP}"
		answer fetched
	else
		answer failed
	fi
) 9> ${LOCK}

exit 0
