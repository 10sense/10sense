<?php

/*
 * Runs after the os-10sense plugin has written a restored configuration: what the
 * legacy diag_backup.php does next and only legacy PHP offers. Run by configd
 * ("10sense restore finish"). Prints {"interface_mismatch": bool}.
 */

require_once 'config.inc';
require_once 'console.inc';
require_once 'auth.inc';
require_once 'util.inc';
require_once 'interfaces.inc';
require_once 'system.inc';
require_once 'filter.inc';
require_once 'rrd.inc';

/* run model migrations for a configuration from an older version */
convert_config();

if (!empty($config['rrddata'])) {
    rrd_import();
    unset($config['rrddata']);
    write_config('Imported the graph data of a restored configuration');
    convert_config();
}

echo json_encode(['interface_mismatch' => is_interface_mismatch(false)]) . PHP_EOL;
