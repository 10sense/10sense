<?php

namespace OPNsense\Tensense\Api;

use OPNsense\Core\Config;
use OPNsense\Tensense\CrashReport;

/**
 * What the legacy crash_reporter.php does.
 *
 *   GET  /api/tensense/crash_reporter/get      {"detected", "can_submit", "email", "report": [{"title", "content"}]}
 *   POST /api/tensense/crash_reporter/submit   {"crash_report": {"email", "description"}}
 *   POST /api/tensense/crash_reporter/dismiss
 */
class CrashReporterController extends GuardedController
{
    protected const PRIVILEGE = 'page-diagnostics-crash-reporter';

    public function getAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        $report = new CrashReport();
        return [
            'detected' => $report->detected() ? '1' : '0',
            'can_submit' => $this->isProduction() ? '1' : '0',
            'email' => (string)Config::getInstance()->object()->system->contact_email,
            'report' => $report->sections(),
        ];
    }

    public function submitAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();
        if (!$this->isProduction()) {
            return $this->failed(gettext('Development deployment is configured so crash reports cannot be sent.'));
        }
        $input = $this->request->getPost('crash_report');
        $email = $this->text($input, 'email');
        $description = $this->text($input, 'description');

        $report = new CrashReport();
        /* without a crash, a report is a problem description and needs a way to answer it */
        if (!$report->detected() && ($email === '' || $description === '')) {
            $message = gettext('This crash report contains no actual crash information. If you want to submit a problem please fill out your e-mail and description below.');
            $validations = [];
            foreach (['email' => $email, 'description' => $description] as $name => $value) {
                if ($value === '') {
                    $validations["crash_report.{$name}"] = $message;
                }
            }
            return ['result' => 'failed', 'validations' => $validations];
        }

        $this->rememberEmail($email);
        if (!$report->submit($email, $description)) {
            return $this->failed(gettext('The crash report could not be sent. It was kept, so you can try again.'));
        }
        return ['result' => 'saved'];
    }

    public function dismissAction()
    {
        if (($denied = $this->denied()) !== null) {
            return $denied;
        }
        if (!$this->request->isPost()) {
            return ['result' => 'failed'];
        }
        $this->throwReadOnly();
        (new CrashReport())->dismiss();
        return ['result' => 'saved'];
    }

    private function isProduction(): bool
    {
        return empty((string)Config::getInstance()->object()->system->deployment);
    }

    private function text($input, string $name): string
    {
        $value = is_array($input) ? ($input[$name] ?? '') : '';
        return is_string($value) ? trim($value) : '';
    }

    private function failed(string $message): array
    {
        return ['result' => 'failed', 'message' => $message];
    }

    /** The legacy page keeps the contact address for the next report. */
    private function rememberEmail(string $email): void
    {
        $config = Config::getInstance()->lock();
        $system = $config->object()->system;
        if ((string)$system->contact_email !== $email) {
            if ($email === '') {
                unset($system->contact_email);
            } else {
                $system->contact_email = $email;
            }
            $config->save();
        }
        $config->unlock();
    }
}
