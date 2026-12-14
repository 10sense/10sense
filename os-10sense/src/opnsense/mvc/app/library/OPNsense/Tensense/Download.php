<?php

namespace OPNsense\Tensense;

use OPNsense\Backup\Local;
use OPNsense\Core\Backend;
use OPNsense\Core\Config;

/**
 * The configuration as a download, with the options of the legacy diag_backup.php:
 * graph (RRD) data and encryption.
 */
class Download
{
    private const CONFIG = '/conf/config.xml';

    /**
     * @param array<string, string> $input rrd ("1" includes the graph data), password (encrypts)
     * @return array {"name", "content"} for the file, or the API answer saying why there is none
     */
    public function build(array $input): array
    {
        $content = (string)@file_get_contents(self::CONFIG);
        if ($content === '') {
            return $this->failed(gettext('The configuration could not be read.'));
        }

        if (($input['rrd'] ?? '0') === '1') {
            /* only legacy PHP can export it */
            $rrd = trim((new Backend())->configdRun('10sense backup rrd'));
            $end = strrpos($content, '</opnsense>');
            if (!str_starts_with($rrd, '<rrddata>') || !str_ends_with($rrd, '</rrddata>') || $end === false) {
                return $this->failed(gettext('The RRD data could not be exported.'));
            }
            $content = substr_replace($content, "\t{$rrd}\n", $end, 0);
        }

        $password = $input['password'] ?? '';
        if ($password !== '') {
            /* the legacy page does not check this, and sends an empty file when it fails */
            $content = (string)(new Local())->encrypt($content, $password);
            if ($content === '') {
                return $this->failed(gettext('The configuration could not be encrypted.'));
            }
        }

        $system = Config::getInstance()->object()->system;
        $host = preg_replace('/[^A-Za-z0-9._-]/', '_', "{$system->hostname}.{$system->domain}");
        return ['name' => "config-{$host}-" . date('YmdHis') . '.xml', 'content' => $content];
    }

    private function failed(string $message): array
    {
        return ['result' => 'failed', 'message' => $message];
    }
}
