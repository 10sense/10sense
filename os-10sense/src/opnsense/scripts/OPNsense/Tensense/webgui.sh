#!/bin/sh

# Makes the web GUI's lighttpd serve the 10sense frontend instead of the legacy GUI,
# or stops it, for the os-10sense plugin. Run by configd ("10sense gui ...") or directly:
#
#   webgui.sh enable    install the lighttpd include file, check the whole configuration,
#                       restart the web GUI; on a failed check the include file is removed
#   webgui.sh disable   remove the include file and restart the web GUI (also the way back
#                       from the console or SSH when the web GUI is unusable)
#   webgui.sh status    {"enabled": "0|1", "installed": "0|1", "current": "0|1"}
#   webgui.sh check     disable when the configuration with the include file fails the check
#                       (run at boot by rc.syshook.d/start/50-10sense)
#
# Exits 0 on success and 1 on failure. configd passes the output on either way.

INCLUDE_FILE=/usr/local/opnsense/scripts/OPNsense/Tensense/webgui.conf
CONFDIR=/usr/local/etc/lighttpd_webgui
TARGET=${CONFDIR}/conf.d/10sense.conf
INDEX=/usr/local/www/10sense/index.html
LIGHTTPD=/usr/local/sbin/lighttpd
CONFIGCTL=/usr/local/sbin/configctl

# lighttpd's own check of the complete configuration, as the web GUI would start it.
# -tt also loads the modules, the certificate and the key. Prints lighttpd's errors.
config_ok()
{
	if [ ! -f "${CONFDIR}/lighttpd.conf" ]; then
		echo "${CONFDIR}/lighttpd.conf does not exist."
		return 1
	fi
	${LIGHTTPD} -tt -f "${CONFDIR}/lighttpd.conf" 2>&1
}

restart_webgui()
{
	echo "Restarting the web GUI."
	# configctl exits 0 even when the restart fails; for a "script" action the
	# reply text is "OK" on success and "Error (N)" (or "Execute error") otherwise.
	REPLY=$(${CONFIGCTL} webgui restart 2>&1)
	[ -n "${REPLY}" ] && echo "${REPLY}"
	[ "$(printf '%s' "${REPLY}" | tr -d '[:space:]')" = "OK" ]
}

flag()
{
	if "$@"; then echo 1; else echo 0; fi
}

case "${1}" in
enable)
	if [ ! -f "${INDEX}" ]; then
		echo "Not enabled: the frontend is not installed (${INDEX} is missing)."
		echo "Build it with \"pnpm build:plugin\" before building the package."
		exit 1
	fi
	if [ -f "${TARGET}" ] && cmp -s "${INCLUDE_FILE}" "${TARGET}"; then
		CHANGED=0
	else
		CHANGED=1
		# copy under a name the include glob (*.conf) skips, then move it into place
		cp "${INCLUDE_FILE}" "${TARGET}.new" && mv -f "${TARGET}.new" "${TARGET}" || exit 1
	fi
	if ! OUTPUT=$(config_ok); then
		rm -f "${TARGET}"
		echo "Not enabled: lighttpd rejects the os-10sense configuration, so it was removed again."
		echo "${OUTPUT}"
		if ! config_ok > /dev/null; then
			echo "The web GUI configuration fails the check without the os-10sense configuration too."
		fi
		exit 1
	fi
	if [ "${CHANGED}" = 0 ]; then
		echo "Already enabled: 10sense GUI is running."
		exit 0
	fi
	if ! restart_webgui; then
		rm -f "${TARGET}"
		echo "Not enabled: the web GUI did not restart, so the os-10sense configuration was removed again."
		echo "Retry \"configctl 10sense gui enable\" once the web GUI starts cleanly."
		exit 1
	fi
	echo "Enabled: the web GUI serves 10sense, reload the page."
	echo "To restore the default GUI, run this from the console or shell:"
	echo "  configctl 10sense gui disable"
	;;
disable)
	if [ -f "${TARGET}" ]; then
		rm -f "${TARGET}"
		echo "Disabled: removed ${TARGET}."
	else
		echo "Already disabled: ${TARGET} does not exist."
	fi
	# also after "already disabled": the running web GUI may still use the include file
	if ! restart_webgui; then
		echo "The web GUI did not restart and may still serve 10sense; retry \"configctl 10sense gui disable\"."
		exit 1
	fi
	echo "The web GUI serves the legacy pages again, reload the page."
	;;
status)
	echo "{\"enabled\": \"$(flag test -f "${TARGET}")\"," \
	    "\"installed\": \"$(flag test -f "${INDEX}")\"," \
	    "\"current\": \"$(flag cmp -s "${INCLUDE_FILE}" "${TARGET}")\"}"
	;;
check)
	if [ ! -f "${TARGET}" ]; then
		exit 0
	fi
	if OUTPUT=$(config_ok); then
		exit 0
	fi
	rm -f "${TARGET}"
	echo "Disabled 10sense: lighttpd rejects the web GUI configuration with the os-10sense configuration."
	echo "${OUTPUT}"
	logger -t 10sense "disabled the os-10sense configuration, lighttpd rejects the web GUI configuration"
	restart_webgui
	exit 1
	;;
*)
	echo "Usage: $(basename "${0}") enable|disable|status|check"
	exit 1
	;;
esac
