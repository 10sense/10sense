<?php

namespace OPNsense\Tensense\Api;

/**
 * Who is signed in to the GUI, and the CSRF token their session needs for
 * POST/PUT/DELETE (header X-CSRFToken). Core has no endpoint that returns it.
 *
 *   GET /api/tensense/session/get   {"username", "csrf", "password_change_required": "0"|"1"}
 *
 * Every signed-in user may call it, whatever their privileges, also while a password
 * change is forced: the frontend needs it to know that (see SessionApiController). It
 * needs no privilege of the plugin either: the ACL is never asked, and
 * page-10sense-settings does not cover api/tensense/session/*. It is a GET that changes
 * nothing but last_access and, when missing, the token, so it needs no CSRF check.
 *
 * It answers only the user's own session, which a cross-site page cannot send (the
 * session cookie is SameSite=Lax) nor read (no CORS headers here).
 */
class SessionController extends SessionApiController
{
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
}
