<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Tensense\Download;
use OPNsense\Tensense\Restore;

/**
 * Downloading and restoring the configuration, from the legacy diag_backup.php.
 *
 *   POST /api/tensense/backup/download  {"download": {"rrd", "password"}}, answers with the file
 *   GET  /api/tensense/backup/areas     {"areas": {key: {value, selected}}}
 *   POST /api/tensense/backup/restore   {"restore": {"content", "password", "areas", "reboot",
 *                                       "keep_console", "flush_history"}}
 */
class BackupController extends GuardedController
{
    protected const PRIVILEGE = 'page-diagnostics-backup-restore';

    public function areasAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $result = [];
        foreach ((new Restore())->areas() as $key => $label) {
            $result[$key] = ['value' => $label, 'selected' => 0];
        }
        return ['areas' => $result];
    }

    /**
     * A POST, so that the password stays out of URLs and logs. It changes nothing,
     * so a read only user may use it, as on the legacy page.
     */
    public function downloadAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $input = $this->request->getPost('download');
        $file = (new Download())->build(is_array($input) ? array_filter($input, 'is_string') : []);
        if (!isset($file['content'])) {
            return $file;
        }
        $this->response->setContentType('application/octet-stream');
        $this->response->setRawHeader("Content-Disposition: attachment; filename={$file['name']}");
        $this->response->setRawHeader('Content-Length: ' . strlen($file['content']));
        $this->response->setRawHeader('Cache-Control: no-store');
        $this->response->setContent($file['content']);
    }

    public function restoreAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();
        $input = $this->request->getPost('restore');
        if (!is_array($input)) {
            return ['result' => 'failed'];
        }
        return (new Restore())->run(array_filter($input, 'is_string'));
    }
}
