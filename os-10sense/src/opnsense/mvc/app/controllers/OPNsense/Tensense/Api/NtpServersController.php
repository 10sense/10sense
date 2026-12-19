<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Core\Backend;
use OPNsense\Core\Config;
use OPNsense\Tensense\NtpServers;

/**
 * The time servers of the legacy services_ntpd.php. A server is addressed by its host.
 *
 *   GET  /api/tensense/ntp_servers/search          {"rows": [{"host", "prefer", "pool", "iburst", "noselect"}]}
 *   GET  /api/tensense/ntp_servers/get/{host}      {"server": {...}}
 *   POST /api/tensense/ntp_servers/add             {"server": {...}}   -> {"result": "saved"}
 *   POST /api/tensense/ntp_servers/set/{host}      {"server": {...}}
 *   POST /api/tensense/ntp_servers/del/{host}
 *   POST /api/tensense/ntp_servers/validate[/{host}]  what add or set would answer, without saving
 *
 * Options are "0"/"1". A change takes effect at once, as on the legacy page: ntpd
 * restarts (and cron, which restarts it in client mode). A server that does not
 * exist is answered with {"result": "failed"}.
 */
class NtpServersController extends GuardedController
{
    protected const PRIVILEGE = 'page-services-ntpd';

    public function searchAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        return ['rows' => (new NtpServers())->rows()];
    }

    public function getAction($host = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $server = (new NtpServers())->read((string)$host);
        return $server === null ? ['result' => 'failed'] : ['server' => $server];
    }

    public function addAction()
    {
        return $this->save(null);
    }

    public function setAction($host = '')
    {
        return $this->save((string)$host);
    }

    public function validateAction($host = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $input = $this->request->getPost('server');
        if (!$this->request->isPost() || !is_array($input)) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();

        $config = Config::getInstance()->lock();
        try {
            $validations = (new NtpServers())->write((string)$host === '' ? null : (string)$host, $input);
        } finally {
            /* never saved: what write() put into the in-memory configuration goes with the request */
            $config->unlock();
        }
        return empty($validations) ? ['result' => 'ok'] : ['result' => 'failed', 'validations' => $validations];
    }

    public function delAction($host = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();
        $config = Config::getInstance()->lock();
        if (!(new NtpServers())->delete((string)$host)) {
            $config->unlock();
            return ['result' => 'failed'];
        }
        $config->save();
        $config->unlock();
        $this->restart();
        return ['result' => 'deleted'];
    }

    private function save(?string $host): array
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $input = $this->request->getPost('server');
        if (!$this->request->isPost() || !is_array($input)) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();

        $config = Config::getInstance()->lock();
        $validations = (new NtpServers())->write($host, $input);
        if (!empty($validations)) {
            $config->unlock();
            return ['result' => 'failed', 'validations' => $validations];
        }
        $config->save();
        $config->unlock();
        $this->restart();
        return ['result' => 'saved'];
    }

    /** What services_ntpd.php runs after a save. */
    private function restart(): void
    {
        $backend = new Backend();
        $backend->configdRun('service restart ntpd');
        $backend->configdRun('cron restart');
    }
}
