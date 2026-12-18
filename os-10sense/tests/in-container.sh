#!/bin/sh
# Lays out core plus the plugin as on a firewall, then serves /api and runs the tests.
set -eu
mkdir -p /usr/local/opnsense/contrib /conf/backup /var/lib/php/tmp /var/lib/php/cache /usr/local/etc /var/run
cp -R /core/. /usr/local/opnsense/
cp -R /core-contrib/. /usr/local/opnsense/contrib/
if [ -d /plugin/src/opnsense ]; then cp -R /plugin/src/opnsense/. /usr/local/opnsense/; fi
php /plugin/tests/make-config.php > /conf/config.xml
# the web GUI user of "Strict security", with what boot hands it (rc.subr.d/php)
adduser -S -D -H -u 789 -s /bin/sh wwwonly
php /plugin/tests/fake-configd.php &
php -d include_path=.:/usr/local/opnsense/mvc:/usr/local/opnsense/contrib \
    -d display_errors=stderr -S 127.0.0.1:8000 /plugin/tests/server.php 2>/tmp/server.log &
su wwwonly -c "php -d include_path=.:/usr/local/opnsense/mvc:/usr/local/opnsense/contrib \
    -d display_errors=stderr -S 127.0.0.1:8001 /plugin/tests/server.php 2>/tmp/server-noroot.log" &
sleep 1
if ! php /plugin/tests/test.php; then
    echo "--- server log"
    grep -v "Accepted\|Closing" /tmp/server.log | tail -40
    echo "--- server log (wwwonly)"
    grep -v "Accepted\|Closing" /tmp/server-noroot.log | tail -40
    exit 1
fi
