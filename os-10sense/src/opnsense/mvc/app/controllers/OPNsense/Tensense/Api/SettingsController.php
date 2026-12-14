<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Base\ApiControllerBase;
use OPNsense\Core\ACL;
use OPNsense\Core\Config;
use OPNsense\Tensense\Pending;
use OPNsense\Tensense\Settings;

/**
 * One endpoint for the system settings that core only offers as legacy pages.
 *
 *   GET  /api/tensense/settings/get          {"settings": {page: {tab: {field: value}}}}
 *   POST /api/tensense/settings/set          the same tree, or any part of it
 *   POST /api/tensense/settings/reconfigure  applies what was saved
 *
 * The URL needs page-10sense-settings. Every field additionally needs the
 * privilege of the legacy page that edits it, so this grants nobody anything new.
 */
class SettingsController extends ApiControllerBase
{
    public function getAction()
    {
        return ['settings' => $this->settings()->read()];
    }

    public function setAction()
    {
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();
        $input = $this->request->getPost('settings');
        if (!is_array($input)) {
            return ['result' => 'failed'];
        }

        $config = Config::getInstance()->lock();
        $settings = $this->settings();
        $changed = false;
        $validations = $settings->write($input, $changed);
        if (!empty($validations)) {
            $config->unlock();
            return ['result' => 'failed', 'validations' => $validations];
        }
        if ($changed) {
            $config->save();
            Pending::add($settings->changedGroups, $settings->staleRoutes);
        }
        $config->unlock();
        return ['result' => 'saved'];
    }

    public function reconfigureAction()
    {
        if (!$this->request->isPost()) {
            return ['status' => 'failed'];
        }
        $this->throwReadOnly();
        $failed = Pending::apply();
        return $failed === null ? ['status' => 'ok'] : ['status' => 'failed', 'command' => $failed];
    }

    private function settings(): Settings
    {
        $acl = new ACL();
        $user = $this->getUserName();
        return new Settings(
            fn(string $privilege) => $acl->hasPrivilege($user, 'page-all') || $acl->hasPrivilege($user, $privilege)
        );
    }
}
