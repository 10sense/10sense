<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Core\Backend;
use OPNsense\Core\Config;
use OPNsense\Tensense\Ppps;

/**
 * What the legacy interfaces_ppps.php and interfaces_ppps_edit.php do. A link is
 * addressed by its device (its `if`, e.g. pppoe0).
 *
 *   GET  /api/tensense/ppps/search              {"rows": [{"id", "type", "links", "description", "assigned"}]}
 *   GET  /api/tensense/ppps/ports               {"serial": [{"value", "label"}], "interface": [{"value", "label"}]}
 *   GET  /api/tensense/ppps/service_providers   core's serviceproviders.xml, as it is
 *   GET  /api/tensense/ppps/get/{id}            {"ppp": {...}}
 *   POST /api/tensense/ppps/add                 {"ppp": {...}}   -> {"result": "saved", "id"}
 *   POST /api/tensense/ppps/set/{id}            {"ppp": {...}}   -> {"result": "saved", "id"}
 *   POST /api/tensense/ppps/del/{id}            -> {"result": "deleted"}, or "failed" with `messages` when it is in use
 *   POST /api/tensense/ppps/validate[/{id}]     what add or set would answer, without saving: {"result": "ok"} or
 *                                               {"result": "failed", "validations"}
 *
 * A change takes effect at once, as on the legacy page: saving a link that an
 * interface is assigned to reconfigures it. A link that does not exist is
 * answered with {"result": "failed"}.
 */
class PppsController extends GuardedController
{
    protected const PRIVILEGE = 'page-interfaces-ppps';

    public function searchAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        return ['rows' => (new Ppps())->rows()];
    }

    public function portsAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        return (new Ppps())->ports();
    }

    /** The providers that the form of a modem (PPP) fills in from: the file, parsed by the GUI. */
    public function serviceProvidersAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $content = Ppps::serviceProviders();
        if ($content === null) {
            return ['result' => 'failed'];
        }
        $this->response->setContentType('application/xml', 'UTF-8');
        $this->response->setContent($content);
    }

    public function getAction($id = '')
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $ppp = (new Ppps())->read((string)$id);
        return $ppp === null ? ['result' => 'failed'] : ['ppp' => $ppp];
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
        $input = $this->request->getPost('ppp');
        if (!$this->request->isPost() || !is_array($input)) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();

        $config = Config::getInstance()->lock();
        try {
            $validations = (new Ppps())->write((string)$id === '' ? null : (string)$id, $input);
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
        $removed = (new Ppps())->delete((string)$id);
        if ($removed !== true) {
            $config->unlock();
            return is_string($removed) ? ['result' => 'failed', 'messages' => [$removed]] : ['result' => 'failed'];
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
        $input = $this->request->getPost('ppp');
        if (!$this->request->isPost() || !is_array($input)) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();

        $config = Config::getInstance()->lock();
        $ppps = new Ppps();
        $validations = $ppps->write($id, $input, $device);
        if (!empty($validations)) {
            $config->unlock();
            return ['result' => 'failed', 'validations' => $validations];
        }
        $config->save();
        $config->unlock();

        /* as interfaces_ppps_edit.php: the interface on the link picks up the change */
        $interface = $ppps->assignedTo($device);
        if ($interface !== null) {
            (new Backend())->configdpRun('interface ppp configure', [$interface]);
        }
        return ['result' => 'saved', 'id' => $device];
    }
}
