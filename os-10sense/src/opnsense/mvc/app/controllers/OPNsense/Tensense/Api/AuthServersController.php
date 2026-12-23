<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Core\Config;
use OPNsense\Tensense\AuthServers;

/**
 * What the legacy system_authservers.php does. A server is addressed by its id (its refid). The
 * local database has the id "local": its form is the password policy of the local accounts, and
 * it can be read, set and validated, but not added or deleted.
 *
 *   GET  /api/tensense/auth_servers/search         {"rows": [{"id", "name", "type", "description", "host", "editable"}]}
 *   GET  /api/tensense/auth_servers/options        {"types": [{"type", "description", "fields": [...]}], "groups": [name]}
 *   GET  /api/tensense/auth_servers/get/{id}       {"server": {...}}
 *   POST /api/tensense/auth_servers/add            {"server": {...}}   -> {"result": "saved", "id"}
 *   POST /api/tensense/auth_servers/set/{id}       {"server": {...}}
 *   POST /api/tensense/auth_servers/del/{id}
 *   POST /api/tensense/auth_servers/validate[/{id}]  what add or set would answer, without saving: {"result": "ok"} or
 *                                                    {"result": "failed", "validations"}
 *
 * A server that does not exist is answered with {"result": "failed"}, not with a 404.
 */
class AuthServersController extends GuardedController
{
    protected const PRIVILEGE = 'page-system-authservers';

    public function searchAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        return ['rows' => (new AuthServers())->rows()];
    }

    public function optionsAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $servers = new AuthServers();
        return ['types' => $servers->types(), 'groups' => $servers->groups()];
    }

    public function getAction($id = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $server = (new AuthServers())->read((string)$id);
        return $server === null ? ['result' => 'failed'] : ['server' => $server];
    }

    public function addAction()
    {
        return $this->save(null);
    }

    public function setAction($id = '')
    {
        return $this->save((string)$id);
    }

    public function validateAction($id = '')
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
            $validations = (new AuthServers())->write((string)$id === '' ? null : (string)$id, $input);
        } finally {
            /* never saved: what write() put into the in-memory configuration goes with the request */
            $config->unlock();
        }
        return empty($validations) ? ['result' => 'ok'] : ['result' => 'failed', 'validations' => $validations];
    }

    public function delAction($id = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();
        $config = Config::getInstance()->lock();
        if (!(new AuthServers())->delete((string)$id)) {
            $config->unlock();
            return ['result' => 'failed'];
        }
        $config->save();
        $config->unlock();
        return ['result' => 'deleted'];
    }

    private function save(?string $id): array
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
        $servers = new AuthServers();
        $validations = $servers->write($id, $input);
        if (!empty($validations)) {
            $config->unlock();
            return ['result' => 'failed', 'validations' => $validations];
        }
        $config->save();
        $config->unlock();
        return ['result' => 'saved'];
    }
}
