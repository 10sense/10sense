<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Tensense\Wireless;

/**
 * What the legacy status_wireless.php shows, for every configured wireless
 * device, also one without an interface. The devices themselves are core's
 * (interfaces/wireless_settings).
 *
 *   GET  /api/tensense/wireless/devices            {"devices": [{"device", "mode", "interface", "label"}]}:
 *                                                  `mode` is bss, adhoc or hostap; the interface on it, else null
 *   GET  /api/tensense/wireless/status/{device}    {"present", "networks": [{"ssid", "bssid", "channel", "rate",
 *                                                  "signal", "noise", "interval", "caps"}], "stations": [{"address",
 *                                                  "aid", "channel", "rate", "signal", "idle", "caps", "flags"}]}:
 *                                                  the last scan; not `present` until the device is applied
 *   POST /api/tensense/wireless/rescan/{device}    {"result": "ok"} once the scan is done, or "failed"
 *
 * A device that is not in the configuration is answered with {"result": "failed"}.
 */
class WirelessController extends GuardedController
{
    protected const PRIVILEGE = 'page-diagnostics-wirelessstatus';

    public function devicesAction()
    {
        return $this->denied() ?? ['devices' => (new Wireless())->devices()];
    }

    public function statusAction($device = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $wireless = new Wireless();
        $status = $wireless->exists((string)$device) ? $wireless->status((string)$device) : null;
        return $status ?? ['result' => 'failed'];
    }

    public function rescanAction($device = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $wireless = new Wireless();
        $done = $this->request->isPost() && $wireless->exists((string)$device) && $wireless->rescan((string)$device);
        return ['result' => $done ? 'ok' : 'failed'];
    }
}
