<?php

/*
 * "Strict security": the web GUI runs as wwwonly, a second server on port 8001. Included by
 * test.php, after the others: they leave files behind that only root can write, as a root
 * process does on a firewall between boot and the toggle.
 */

const NOROOT = 8001;
const PENDING = '/var/lib/php/tmp/10sense_pending.json';

function noroot(string $action, ?array $body = null): array
{
    return call($body === null ? 'GET' : 'POST', $action, 'admin', $body, 'secret', NOROOT);
}

/** What boot does for the web GUI user (rc.subr.d/php): the files it needs are its own. */
function bootOwnership(): void
{
    foreach (['/conf', '/conf/config.xml', '/conf/backup', '/var/lib/php/cache', '/var/lib/php/sessions'] as $path) {
        if (file_exists($path)) {
            chown($path, 'wwwonly');
        }
    }
    foreach (glob('/conf/backup/*.xml') ?: [] as $backup) {
        chown($backup, 'wwwonly');
    }
    chmod('/var/lib/php/tmp', 01777);
}

echo "strict security (web GUI as wwwonly)\n";
bootOwnership();
@unlink(PENDING);
[$status, $body] = noroot('get');
check('reads the settings', $status == 200 && !empty($body['settings']), [$status, $body]);
[$status, $result] = noroot('set', ['settings' => ['general' => ['identity' => ['hostname' => 'strict']]]]);
check('saves', $status == 200 && ($result['result'] ?? null) === 'saved', [$status, $result]);
check('and writes the configuration', xml('system/hostname') === 'strict');
forgetCommands();
[, $result] = noroot('reconfigure', []);
check('applies', ($result['status'] ?? null) === 'ok', $result);
check('what was saved', in_array('service restart hostname', commands()), commands());

/* root made the file after boot, in the sticky tmp directory: wwwonly can neither open nor remove it */
@unlink(PENDING);
file_put_contents(PENDING, '{"groups":[],"routes":[]}');
chown(PENDING, 'root');
chmod(PENDING, 0644);
$before = file_get_contents('/conf/config.xml');
[$status, $result] = noroot('set', ['settings' => ['general' => ['identity' => ['hostname' => 'unsaved']]]]);
check('an unopenable pending file is an error', $status >= 400 && ($result['result'] ?? null) !== 'saved', [$status, $result]);
check('and nothing is saved that would never be applied', file_get_contents('/conf/config.xml') === $before);
@unlink(PENDING);
[, $result] = noroot('set', ['settings' => ['general' => ['identity' => ['hostname' => 'strict']]]]);
check('a reboot (the owner is wwwonly again) fixes it', ($result['result'] ?? null) === 'saved', $result);

echo "configd actions\n";
/* configd's own format: [section], then key:value lines, # comments */
$actions = [];
$section = null;
foreach (file('/usr/local/opnsense/service/conf/actions.d/actions_10sense.conf', FILE_IGNORE_NEW_LINES) as $line) {
    if (preg_match('/^\[(.+)\]$/', $line, $match)) {
        $section = $match[1];
        $actions[$section] = [];
    } elseif ($section !== null && !str_starts_with($line, '#') && str_contains($line, ':')) {
        [$key, $value] = explode(':', $line, 2);
        $actions[$section][$key] = $value;
    }
}
check('actions found', count($actions) > 0, $actions);
foreach ($actions as $name => $action) {
    $groups = explode(',', $action['allowed_groups'] ?? '');
    check("{$name} is for wheel and wwwonly", in_array('wheel', $groups) && in_array('wwwonly', $groups), $action);
}
