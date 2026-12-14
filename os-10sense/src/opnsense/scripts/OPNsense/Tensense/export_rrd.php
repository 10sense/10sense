<?php

/*
 * Prints the graph data as the <rrddata> element of a configuration backup, for
 * the os-10sense plugin. Run by configd ("10sense backup rrd").
 */

require_once 'config.inc';
require_once 'util.inc';
require_once 'rrd.inc';

echo rrd_export();
