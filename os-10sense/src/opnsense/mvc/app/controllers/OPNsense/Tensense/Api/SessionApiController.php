<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Base\ApiControllerBase;
use OPNsense\Core\Config;

/**
 * An endpoint for the signed-in GUI user's own session, which works while a password
 * change is forced. It replaces the standard authentication, as the captive portal's
 * AccessController does: doAuth() would apply the ACL, which then lets the user reach
 * nothing but the password page.
 *
 * So a subclass gets no ACL check and no CSRF check from core. It makes its own.
 */
abstract class SessionApiController extends ApiControllerBase
{
    /** The one HTTP method of its actions. */
    protected const METHOD = 'GET';

    /**
     * A session with a user that has not expired, by the rule of ControllerRoot::doAuth().
     */
    public function beforeExecuteRoute($dispatcher)
    {
        $this->response->setHeader('Cache-Control', 'no-store');
        $this->response->setHeader('X-Content-Type-Options', 'nosniff');
        if ($this->isExternalClient()) {
            /* an API key has no session, so there is nothing to answer for */
            return $this->refuse(400, 'Only for a GUI session, not an API key');
        }
        if ($this->request->getMethod() !== static::METHOD) {
            $this->response->setHeader('Allow', static::METHOD);
            return $this->refuse(405, 'Method Not Allowed');
        }
        if (!$this->session->has('Username')) {
            return $this->refuse(401, 'Not signed in');
        }
        $timeout = (int)Config::getInstance()->object()->system->webgui->session_timeout;
        $timeout = $timeout > 0 ? $timeout * 60 : 14400;
        if ($this->session->has('last_access') && $this->session->get('last_access') < time() - $timeout) {
            /*
             * As doAuth(). Like there, the removal is not written to the session: the
             * dispatcher closes the session only after an action has run. The next
             * legacy page logs the user out.
             */
            $this->session->remove('Username');
            $this->session->remove('last_access');
            return $this->refuse(401, 'Session expired');
        }
        $this->session->set('last_access', time());
        $this->logged_in_user = $this->session->get('Username');
        return true;
    }

    /** The user in the configuration, null for one that is not local. */
    protected function findUser(string $username): ?\SimpleXMLElement
    {
        foreach (Config::getInstance()->object()->system->user as $user) {
            if ((string)$user->name === $username) {
                return $user;
            }
        }
        return null;
    }

    protected function refuse(int $status, string $message): bool
    {
        $this->response->setStatusCode($status);
        $this->response->setContentType('application/json', 'UTF-8');
        $this->response->setContent(['status' => $status, 'message' => $message]);
        return false;
    }
}
