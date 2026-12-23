#!/bin/sh
# Lays out core's web GUI and the plugin as on a firewall, then runs test.php.
set -eu
confdir=/usr/local/etc/lighttpd_webgui
mkdir -p $confdir/conf.d /usr/local/www /usr/local/opnsense/www/css /var/lib/php/tmp /var/run
cp /core/etc/lighttpd_webgui/conf.d/* $confdir/conf.d/
cp -R /plugin/src/opnsense/. /usr/local/opnsense/
cp -R /plugin/src/etc/. /usr/local/etc/
cp /plugin/tests/webgui/configctl /usr/local/sbin/configctl

# The frontend: the staged build when there is one, otherwise a stand-in.
if [ -f /plugin/src/www/10sense/index.html ]; then
	cp -R /plugin/src/www/. /usr/local/www/
	echo "frontend: the staged build"
else
	mkdir -p /usr/local/www/10sense/assets
	echo '<!doctype html><html><head><script type="module" src="/10sense/assets/index-Ab12Cd34.js"></script></head><body><div id="app"></div></body></html>' \
	    > /usr/local/www/10sense/index.html
	# large enough for core's compression
	for i in $(seq 200); do echo "console.log('10sense line $i')"; done > /usr/local/www/10sense/assets/index-Ab12Cd34.js
	echo '{"name":"OPNsense"}' > /usr/local/www/10sense/app.webmanifest
	echo 'body{margin:0}' > /usr/local/www/10sense/assets/index-Ef56Gh78.css
	echo "frontend: a stand-in (run pnpm build:plugin to test the real one)"
fi

# Core's pages, as stand-ins that say which one answered.
echo '<?php echo "LEGACY index.php uri=" . $_SERVER["REQUEST_URI"];' > /usr/local/www/index.php
echo '<?php echo "LEGACY xmlrpc.php";' > /usr/local/www/xmlrpc.php
echo '<?php echo "LEGACY system_general.php";' > /usr/local/www/system_general.php
echo '<?php echo "LEGACY passwordmg";' > /usr/local/www/system_usermanager_passwordmg.php
echo '<?php echo "API uri=" . $_SERVER["REQUEST_URI"];' > /usr/local/opnsense/www/api.php
echo '<?php echo "MVC uri=" . $_SERVER["REQUEST_URI"];' > /usr/local/opnsense/www/index.php
echo 'legacy css' > /usr/local/opnsense/www/css/x.css
mkdir -p /usr/local/www/javascript && echo 'legacy js' > /usr/local/www/javascript/x.js

openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=localhost \
    -keyout /tmp/key.pem -out /tmp/cert.pem 2>/dev/null
php /plugin/tests/webgui/make-config.php /tmp/cert.pem /tmp/key.pem > $confdir/lighttpd.conf

if ! php /plugin/tests/webgui/test.php; then
	echo "--- lighttpd log"
	tail -20 /tmp/lighttpd.log 2>/dev/null || true
	exit 1
fi
