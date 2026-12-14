<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Base\ApiControllerBase;
use OPNsense\Core\Config;

/**
 * Who is signed in to the GUI, and the CSRF token their session needs for
 * POST/PUT/DELETE (header X-CSRFToken). Core has no endpoint that returns it.
 *
 *   GET /api/tensense/session/get   {"username", "csrf", "password_change_required": "0"|"1"}
 *
 * Every signed-in user may call it, whatever their privileges, also while a password
 * change is forced: the frontend needs it to know that. So it replaces the standard
 * authentication, as the captive portal's AccessController does. doAuth() would apply
 * the ACL, which lets a user without a privilege for this URL, or with a forced
 * password change, reach nothing but the password page. It needs no privilege of the
 * plugin either: the ACL is never asked, and page-10sense-settings does not cover
 * api/tensense/session/*.
 *
 * It answers only the user's own session, which a cross-site page cannot send (the
 * session cookie is SameSite=Lax) nor read (no CORS headers here).
 */
class SessionController extends ApiControllerBase
{
    /**
     * A session with a user that has not expired, by the rule of ControllerRoot::doAuth().
     * Nothing else: no ACL, no CSRF check (this is a GET that changes nothing but
     * last_access and, when missing, the token).
     */
    public function beforeExecuteRoute($dispatcher)
    {
        $this->response->setHeader('Cache-Control', 'no-store');
        $this->response->setHeader('X-Content-Type-Options', 'nosniff');
        if ($this->isExternalClient()) {
            /* an API key has no session, so there is no token to give */
            return $this->refuse(400, 'Only for a GUI session, not an API key');
        }
        if (!$this->request->isGet()) {
            $this->response->setHeader('Allow', 'GET');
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

    public function getAction()
    {
        /*
         * Security::getToken() creates $PHALCON/CSRF$ when the session has none. The
         * legacy pages (www/csrf.inc) create both the token and its key together and
         * replace both when either is missing, which would invalidate the token given
         * here. So make sure the key exists too.
         */
        $token = $this->security->getToken();
        $this->security->getTokenKey();
        return [
            'username' => $this->getUserName(),
            'csrf' => $token,
            'password_change_required' => empty($this->session->get('user_shouldChangePassword')) ? '0' : '1',
        ];
    }

    private function refuse(int $status, string $message): bool
    {
        $this->response->setStatusCode($status);
        $this->response->setContentType('application/json', 'UTF-8');
        $this->response->setContent(['status' => $status, 'message' => $message]);
        return false;
    }
}
