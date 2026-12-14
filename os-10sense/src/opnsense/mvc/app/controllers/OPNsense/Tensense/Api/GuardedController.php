<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Base\ApiControllerBase;
use OPNsense\Core\ACL;

/**
 * An endpoint that replaces one legacy page. The URL needs page-10sense-settings,
 * and every action also needs the privilege of that page.
 */
abstract class GuardedController extends ApiControllerBase
{
    /** The core privilege of the legacy page. */
    protected const PRIVILEGE = '';

    /** null when the user may go on, otherwise the answer to give. */
    protected function denied(): ?array
    {
        $acl = new ACL();
        $user = $this->getUserName();
        if ($acl->hasPrivilege($user, 'page-all') || $acl->hasPrivilege($user, static::PRIVILEGE)) {
            return null;
        }
        $this->response->setStatusCode(403, 'Forbidden');
        return ['status' => 403, 'message' => 'Forbidden'];
    }
}
