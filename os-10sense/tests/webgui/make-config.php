<?php

/*
 * Prints the web GUI's lighttpd.conf as core writes it: core's own
 * webgui_generate_config() from the checkout, for an HTTPS GUI on 443 with the
 * redirect from 80 and HSTS. Only the two helpers it calls are stubbed.
 * Usage: php make-config.php <cert.pem> <key.pem>
 */

function shell_safe()
{
}

function is_ipaddrv6($address)
{
    return str_contains($address, ':');
}

require '/core/etc/inc/plugins.inc.d/webgui.inc';

$config = [
    'system' => ['webgui' => ['protocol' => 'https', 'ssl-hsts' => '1']],
    /* lighttpd's errors to its stderr, as there is no syslog here */
    'syslog' => ['nologlighttpd' => '1'],
];

echo webgui_generate_config(
    '443',
    file_get_contents($argv[1]),
    file_get_contents($argv[2]),
    '',
    ['0.0.0.0'],
    '/usr/local/etc/lighttpd_webgui'
);
