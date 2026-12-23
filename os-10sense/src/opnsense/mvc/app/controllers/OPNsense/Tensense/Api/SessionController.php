<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Core\ACL;
use OPNsense\Core\Config;
use OPNsense\Firewall\Util;

/**
 * Who is signed in to the GUI, what they may use, and the CSRF token their session
 * needs for POST/PUT/DELETE (header X-CSRFToken). Core has no endpoint that returns it.
 *
 *   GET /api/tensense/session/get
 *   {"username", "hostname", "csrf", "password_change_required": "0"|"1", "access": ["ui/ids/*", …]}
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
            'hostname' => (string)Config::getInstance()->object()->system->hostname,
            'csrf' => $token,
            'password_change_required' => empty($this->session->get('user_shouldChangePassword')) ? '0' : '1',
            'access' => $this->accessPatterns(),
        ];
    }

    /**
     * The URL patterns of the user's privileges, for the frontend to hide what they
     * cannot open: as ACL::urlMasks(), which is private, without the logout and menu
     * URLs everyone has. The ACL still decides on each request.
     */
    private function accessPatterns(): array
    {
        $username = $this->getUserName();
        if ($this->findUser($username) === null) {
            /* the ACL knows the users of the configuration only */
            return [];
        }
        $address = $_SERVER['REMOTE_ADDR'] ?? '';
        $patterns = [];
        foreach ((new ACL())->userUrlMasks($username) as [$pattern, $networks]) {
            /* a group may be limited to the networks its members come from */
            $allowed = empty($networks);
            foreach ($networks as $network) {
                $allowed = $allowed || Util::isIPInCIDR($address, $network);
            }
            if ($allowed) {
                $patterns[] = $pattern;
            }
        }
        return in_array('*', $patterns, true) ? ['*'] : array_values(array_unique($patterns));
    }
}
