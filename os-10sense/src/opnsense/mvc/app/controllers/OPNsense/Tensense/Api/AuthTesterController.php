<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Tensense\AuthTester;

/**
 * What the legacy diag_authentication.php does.
 *
 *   GET  /api/tensense/auth_tester/servers   {"servers": [name]}
 *   POST /api/tensense/auth_tester/test      {"tester": {"server", "username", "password"}}
 *        -> {"result": "ok", "authenticated": true, "groups": [name],
 *            "locations": [{"uri", "networks": [..]}], "attributes": {name: value}}
 *        -> {"result": "ok", "authenticated": false, "errors": [..]}
 *        -> {"result": "failed", "validations": {"tester.<field>": message}}
 *
 * A wrong password is a result, not a failure of the request. The password is
 * only passed to the authentication server.
 */
class AuthTesterController extends GuardedController
{
    protected const PRIVILEGE = 'page-diagnostics-authentication';

    public function serversAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        return ['servers' => (new AuthTester())->servers()];
    }

    public function testAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $input = $this->request->getPost('tester');
        if (!$this->request->isPost() || !is_array($input)) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();

        $tester = new AuthTester();
        $server = is_string($input['server'] ?? null) ? $input['server'] : '';
        $username = is_string($input['username'] ?? null) ? $input['username'] : '';
        $password = is_string($input['password'] ?? null) ? $input['password'] : '';

        $validations = [];
        if (!in_array($server, $tester->servers(), true)) {
            $validations['tester.server'] = sprintf(gettext('%s is not a valid authentication server'), $server);
        }
        foreach (['username' => $username, 'password' => $password] as $field => $value) {
            if ($value === '') {
                $validations["tester.{$field}"] = gettext('A username and password must be specified.');
            }
        }
        if (!empty($validations)) {
            return ['result' => 'failed', 'validations' => $validations];
        }
        return ['result' => 'ok'] + $tester->test($server, $username, $password);
    }
}
