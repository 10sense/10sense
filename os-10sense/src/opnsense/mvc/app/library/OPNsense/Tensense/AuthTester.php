<?php

namespace OPNsense\Tensense;

use OPNsense\Auth\AuthenticationFactory;
use OPNsense\Core\ACL;
use OPNsense\Core\Config;

/**
 * What the legacy diag_authentication.php does: authenticate a user against one
 * of the authentication servers, and say what that user may do.
 */
class AuthTester
{
    /** @return list<string> the names of the servers, the local database first */
    public function servers(): array
    {
        return array_keys((new AuthenticationFactory())->listServers());
    }

    /**
     * @return array{authenticated: bool, groups?: list<string>, locations?: list<array>, attributes?: array, errors?: list<string>}
     */
    public function test(string $server, string $username, string $password): array
    {
        $factory = new AuthenticationFactory();
        $config = $factory->listServers()[$server] ?? null;
        /* the legacy page names the local database by its untranslated name */
        $authenticator = $config === null ? null : $factory->get($config['type'] === 'local' ? 'Local Database' : $config['name']);
        if ($authenticator === null) {
            return ['authenticated' => false, 'errors' => [gettext('Authentication failed.')]];
        }

        if (!$authenticator->authenticate($username, $password)) {
            $errors = [gettext('Authentication failed.')];
            foreach ($authenticator->getLastAuthErrors() as $name => $value) {
                $errors[] = "{$name}: " . (is_array($value) ? implode(',', $value) : $value);
            }
            return ['authenticated' => false, 'errors' => $errors];
        }

        /* the server may have created the user */
        Config::getInstance()->forceReload();
        $user = $authenticator->getUserName($username);

        $locations = [];
        foreach ((new ACL())->userUrlMasks($username) as [$uri, $networks]) {
            $locations[] = ['uri' => (string)$uri, 'networks' => array_values($networks)];
        }
        $attributes = [];
        foreach ($authenticator->getLastAuthProperties() as $name => $value) {
            $attributes[(string)$name] = is_array($value) ? implode(',', $value) : (string)$value;
        }
        return [
            'authenticated' => true,
            'groups' => $this->groups($user),
            'locations' => $locations,
            'attributes' => $attributes,
        ];
    }

    /** @return list<string> the local groups a local user is a member of */
    private function groups(string $username): array
    {
        $system = Config::getInstance()->object()->system;
        $uid = null;
        foreach ($system->user as $user) {
            if ((string)$user->name === $username) {
                $uid = (string)$user->uid;
                break;
            }
        }
        $groups = [];
        if ($uid !== null) {
            foreach ($system->group as $group) {
                if (in_array($uid, explode(',', (string)$group->member), true)) {
                    $groups[] = (string)$group->name;
                }
            }
        }
        return $groups;
    }
}
