<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Core\Backend;

/**
 * Refreshes the release list that GET /api/core/firmware/status reads its
 * product_latest from, without an update check. Core only refreshes it in an
 * update check and in a daily cron job.
 *
 *   POST /api/tensense/firmware/release   {"result": "fetched"|"fresh"|"busy"|"failed", "latest"}
 *
 * The firewall fetches at most once in 6 hours (scripts/OPNsense/Tensense/release.sh).
 * Synchronous: a fetch may take a minute.
 */
class FirmwareController extends GuardedController
{
    /** The privilege of core's firmware API: who may read the status may refresh it. */
    protected const PRIVILEGE = 'page-system-firmware-manualupdate';

    private const RESULTS = ['fetched', 'fresh', 'busy', 'failed'];

    /** A POST: it changes what the firewall has, though not its configuration. */
    public function releaseAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $output = json_decode(trim((new Backend())->configdRun('10sense firmware release')), true);
        if (!is_array($output) || !in_array($output['result'] ?? null, self::RESULTS, true)) {
            return ['result' => 'failed'];
        }
        return ['result' => $output['result'], 'latest' => (string)($output['latest'] ?? '')];
    }
}
