<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Core\Backend;
use OPNsense\Core\Config;
use OPNsense\Tensense\PppForm;
use OPNsense\Tensense\PppLink;
use OPNsense\Tensense\PppModem;
use OPNsense\Tensense\Ppps;

/**
 * What the legacy interfaces_ppps.php and interfaces_ppps_edit.php do. A link is
 * addressed by its device (its `if`, e.g. pppoe0). One list, and a form for each
 * kind of link: PPPoE, PPTP and L2TP (`PppLink`, the form `ppp`), and a modem
 * (`PppModem`, the form `modem`). A form only finds the links of its kind.
 *
 *   GET  /api/tensense/ppps/search                 {"rows": [{"id", "type", "links", "description", "assigned"}]}
 *   POST /api/tensense/ppps/del/{id}               -> {"result": "deleted"}, or "failed" with `messages` when it is in use
 *   GET  /api/tensense/ppps/service_providers      {"countries": [{"code", "providers": [{"name", "plans":
 *                                                  [{"name", "apn", "username", "password", "cdma"}]}]}]}: the plans
 *                                                  of core's database of mobile broadband providers
 *
 *   GET  /api/tensense/ppps/get[/{id}]             {"ppp": {...}, "ports": [{"value", "label"}]}, no "ppp" without id
 *   POST /api/tensense/ppps/add                    {"ppp": {...}}   -> {"result": "saved", "id"}
 *   POST /api/tensense/ppps/set/{id}               {"ppp": {...}}   -> {"result": "saved", "id"}
 *   POST /api/tensense/ppps/validate[/{id}]        what add or set would answer, without saving: {"result": "ok"} or
 *                                                  {"result": "failed", "validations"}
 *
 *   GET  /api/tensense/ppps/get_modem[/{id}]       {"modem": {...}, "ports": [{"value", "label"}]}
 *   POST /api/tensense/ppps/add_modem              {"modem": {...}} -> {"result": "saved", "id"}
 *   POST /api/tensense/ppps/set_modem/{id}         {"modem": {...}} -> {"result": "saved", "id"}
 *   POST /api/tensense/ppps/validate_modem[/{id}]  as validate
 *
 * `ports` is what the link can be on: the network devices of a link, the serial
 * devices of a modem. A change takes effect at once, as on the legacy page:
 * saving a link that an interface is assigned to reconfigures it. A link that
 * does not exist is answered with {"result": "failed"}.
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

    /** The plans of the mobile broadband providers that a modem's form fills in from. */
    public function serviceProvidersAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $countries = PppModem::serviceProviders();
        return $countries === null ? ['result' => 'failed'] : ['countries' => $countries];
    }

    public function getAction($id = '')
    {
        return $this->read(new PppLink(), (string)$id);
    }

    public function addAction()
    {
        return $this->save(new PppLink(), null);
    }

    public function setAction($id = '')
    {
        return $this->save(new PppLink(), (string)$id);
    }

    public function validateAction($id = '')
    {
        return $this->check(new PppLink(), (string)$id);
    }

    public function getModemAction($id = '')
    {
        return $this->read(new PppModem(), (string)$id);
    }

    public function addModemAction()
    {
        return $this->save(new PppModem(), null);
    }

    public function setModemAction($id = '')
    {
        return $this->save(new PppModem(), (string)$id);
    }

    public function validateModemAction($id = '')
    {
        return $this->check(new PppModem(), (string)$id);
    }

    /** A link's form with what it can be on; only that without an id, for a new one. */
    private function read(PppForm $form, string $id): array
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if ($id === '') {
            return ['ports' => $form->ports()];
        }
        $values = $form->read($id);
        return $values === null ? ['result' => 'failed'] : [$form::KEY => $values, 'ports' => $form->ports()];
    }

    /** @return array<string, mixed>|null the posted form, null when there is none */
    private function posted(PppForm $form): ?array
    {
        $input = $this->request->getPost($form::KEY);
        return $this->request->isPost() && is_array($input) ? $input : null;
    }

    private function check(PppForm $form, string $id): array
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $input = $this->posted($form);
        if ($input === null) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();

        $config = Config::getInstance()->lock();
        try {
            $validations = $form->write($id === '' ? null : $id, $input);
        } finally {
            /* never saved: what write() put into the in-memory configuration goes with the request */
            $config->unlock();
        }
        return empty($validations) ? ['result' => 'ok'] : ['result' => 'failed', 'validations' => $validations];
    }

    private function save(PppForm $form, ?string $id): array
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $input = $this->posted($form);
        if ($input === null) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();

        $config = Config::getInstance()->lock();
        $validations = $form->write($id, $input, $device);
        if (!empty($validations)) {
            $config->unlock();
            return ['result' => 'failed', 'validations' => $validations];
        }
        $config->save();
        $config->unlock();

        /* as interfaces_ppps_edit.php: the interface on the link picks up the change */
        $interface = (new Ppps())->assignedTo($device);
        if ($interface !== null) {
            (new Backend())->configdpRun('interface ppp configure', [$interface]);
        }
        return ['result' => 'saved', 'id' => $device];
    }
}
