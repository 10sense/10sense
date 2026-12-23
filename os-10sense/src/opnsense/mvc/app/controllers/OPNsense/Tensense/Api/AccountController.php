<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Auth\AuthenticationFactory;
use OPNsense\Auth\User;
use OPNsense\Core\ACL;
use OPNsense\Core\Backend;
use OPNsense\Core\Config;
use OPNsense\Mvc\Security;

/**
 * The signed-in user's own password, as the legacy system_usermanager_passwordmg.php.
 *
 *   POST /api/tensense/account/password   {"account": {"current", "password", "confirm"}}
 *
 * A forced password change locks the user out of every plugin URL, so the standard
 * authentication cannot serve this (see SessionApiController). Its CSRF and ACL checks
 * are made here: the privilege asked for is that of the legacy page, which every user
 * has while a change is forced. Whose password changes comes from the session alone.
 */
class AccountController extends SessionApiController
{
    protected const METHOD = 'POST';

    private const PAGE = '/system_usermanager_passwordmg.php';

    public function beforeExecuteRoute($dispatcher)
    {
        if (!parent::beforeExecuteRoute($dispatcher)) {
            return false;
        }
        $token = $this->request->getHeader('X_CSRFTOKEN');
        if (!(new Security($this->session, $this->request))->checkToken(null, $token)) {
            $this->getLogger()->error('no matching csrf found for request');
            return $this->refuse(403, 'CSRF check failed');
        }
        if (!(new ACL())->isPageAccessible($this->getUserName(), self::PAGE)) {
            return $this->refuse(403, 'Forbidden');
        }
        /* messages in the user's language, as doAuth() would have set it */
        $this->setLang();
        return true;
    }

    public function passwordAction()
    {
        $username = $this->getUserName();
        if ((new ACL())->hasPrivilege($username, 'user-config-readonly')) {
            /* the legacy page reports success here, though nothing is saved */
            return $this->failed(sprintf(
                gettext('User %s denied for write access (user-config-readonly set)'),
                $username
            ));
        }
        $body = $this->request->getJsonRawBody();
        $input = is_array($body) && is_array($body['account'] ?? null) ? $body['account'] : [];
        $text = fn(string $name): string => is_string($input[$name] ?? null) ? $input[$name] : '';
        [$current, $password, $confirm] = [$text('current'), $text('password'), $text('confirm')];

        $config = Config::getInstance()->lock();
        try {
            $user = $this->findUser($username);
            if ($user === null) {
                return $this->failed(gettext('Sorry, you cannot change settings for a non-local user.'));
            }
            $validations = $this->validate($username, (string)$user->password, $current, $password, $confirm);
            if (!empty($validations)) {
                return ['result' => 'failed', 'validations' => $validations];
            }
            $hash = (new User())->generatePasswordHash($password);
            if ($hash === false || strpos($hash, '$') !== 0) {
                $this->getLogger('audit')->error(sprintf('Failed to hash password for user %s', $username));
                return $this->failed(sprintf(gettext('Failed to hash password for user %s'), $username));
            }
            /* openssl (compliance mode) cuts a long password off: it would never verify */
            if (!password_verify($password, $hash)) {
                return ['result' => 'failed', 'validations' => [
                    'account.password' => gettext('The password is too long.'),
                ]];
            }
            $user->password = $hash;
            $user->pwd_changed_at = microtime(true);
            $config->save();
        } finally {
            $config->unlock();
        }
        /* the account of the operating system, e.g. for SSH */
        (new Backend())->configdpRun('auth sync user', [$username]);
        /* only now: a failed save keeps the change required */
        $this->session->remove('user_shouldChangePassword');
        $this->getLogger('audit')->notice(sprintf('user "%s" changed their password', $username));
        return ['result' => 'saved'];
    }

    private function findUser(string $username): ?\SimpleXMLElement
    {
        foreach (Config::getInstance()->object()->system->user as $user) {
            if ((string)$user->name === $username) {
                return $user;
            }
        }
        return null;
    }

    /** @return array messages by field, empty when the new password may be saved */
    private function validate(
        string $username,
        string $hash,
        string $current,
        string $password,
        string $confirm
    ): array {
        $required = gettext('A value is required.');
        $validations = [];
        if ($current === '') {
            $validations['account.current'] = $required;
        } elseif (!password_verify($current, $hash)) {
            $this->getLogger('audit')->warning(sprintf(
                'user "%s" gave a wrong current password while changing it',
                $username
            ));
            $validations['account.current'] = gettext('The current password is not correct.');
        }
        if ($password === '') {
            $validations['account.password'] = $required;
        } elseif (preg_match('/[\x00-\x1f\x7f]/', $password)) {
            /* openssl (compliance mode) hashes line by line: no password would verify */
            $validations['account.password'] = gettext('The password may not contain control characters.');
        }
        if ($confirm !== $password) {
            $validations['account.confirm'] = gettext('The passwords do not match.');
        }
        if (empty($validations)) {
            $messages = (new AuthenticationFactory())->get('Local Database')
                ->checkPolicy($username, $current, $password);
            if (!empty($messages)) {
                $validations['account.password'] = implode(' ', $messages);
            }
        }
        return $validations;
    }

    private function failed(string $message): array
    {
        return ['result' => 'failed', 'message' => $message];
    }
}
