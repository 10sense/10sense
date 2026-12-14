<?php

/* /api/tensense/crash_reporter/*, included by test.php. The container has no network. */

function crash(string $action, ?array $body = null, string $user = 'admin'): array
{
    return call($body === null ? 'GET' : 'POST', "crash_reporter/{$action}", $user, $body ?: null);
}

function titles(array $report): array
{
    return array_column($report['report'] ?? [], 'title');
}

echo "crash reporter\n";
set(['general' => ['identity' => ['deployment' => 'production']]]);
check('needs the privilege of the legacy page', crash('get', null, 'general')[0] == 403);
check('and so does dismissing', call('POST', 'crash_reporter/dismiss', 'general')[0] == 403);

[$status, $report] = crash('get');
check('nothing detected', $status == 200 && ($report['detected'] ?? null) === '0', [$status, $report]);
check('a report can be sent', ($report['can_submit'] ?? null) === '1', $report);

[, $result] = call('POST', 'crash_reporter/submit', 'admin', ['crash_report' => ['email' => 'a@example.com']]);
check(
    'without a crash a description is required',
    array_keys($result['validations'] ?? []) === ['crash_report.description'],
    $result
);

@mkdir('/var/crash', 0750, true);
file_put_contents('/var/crash/info.0', "panic: test \xff");
file_put_contents('/var/crash/bounds', '1');
file_put_contents('/var/lib/php/tmp/PHP_errors.log', "PHP Fatal error: test\n");
[, $report] = crash('get');
check('a crash is detected', ($report['detected'] ?? null) === '1', $report);
check(
    'with the system, the PHP errors and the dump',
    titles($report) === ['System Information', 'PHP Errors', '/var/crash/info.0'],
    titles($report)
);

[, $result] = call('POST', 'crash_reporter/submit', 'admin', ['crash_report' => ['email' => 'a@example.com']]);
check('a failed upload is reported', ($result['result'] ?? null) === 'failed' && !empty($result['message']), $result);
check('and keeps the report', file_exists('/var/crash/info.0') && file_exists('/var/lib/php/tmp/PHP_errors.log'));
check('the contact address is remembered', xml('system/contact_email') === 'a@example.com');

[, $result] = call('POST', 'crash_reporter/submit', 'readonly', ['crash_report' => []]);
check('a read only user cannot send', ($result['result'] ?? null) !== 'saved' && file_exists('/var/crash/info.0'), $result);
[, $result] = crash('dismiss');
check('dismiss refuses GET', ($result['result'] ?? null) === 'failed' && file_exists('/var/crash/info.0'));
[, $result] = call('POST', 'crash_reporter/dismiss');
check('dismiss deletes the report', ($result['result'] ?? null) === 'saved' && !file_exists('/var/crash/info.0') &&
    !file_exists('/var/lib/php/tmp/PHP_errors.log'), $result);
check('and nothing else', file_exists('/var/crash/bounds'));

set(['general' => ['identity' => ['deployment' => 'development']]]);
[, $report] = crash('get');
[, $result] = call('POST', 'crash_reporter/submit', 'admin', ['crash_report' => []]);
check('a development system cannot send', ($report['can_submit'] ?? null) === '0' && ($result['result'] ?? null) === 'failed');
