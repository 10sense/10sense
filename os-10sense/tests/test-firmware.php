<?php

/*
 * /api/tensense/firmware/release, included by test.php. The fake configd runs the
 * real release.sh, with stand-ins for core's firmware scripts (tests/firmware/).
 */

function release(string $user = 'updater'): array
{
    return call('POST', 'firmware/release', $user);
}

function fetches(): int
{
    $log = @file('/tmp/firmware.log', FILE_IGNORE_NEW_LINES) ?: [];
    return count(array_filter($log, fn($line) => $line === '-S -u changelog fetch'));
}

function forgetFetch(): void
{
    @unlink('/tmp/10sense_release.stamp');
}

echo "firmware: release list\n";
@unlink('/tmp/firmware.log');
forgetFetch();
check('needs the privilege of the firmware page', release('general')[0] == 403);
check('and the plugin privilege', release('outsider')[0] == 403);
check('and nothing was fetched', fetches() === 0);
check('only a POST refreshes', (call('GET', 'firmware/release', 'updater')[1]['result'] ?? null) === 'failed');

file_put_contents('/tmp/firmware.release', "26.7.12\n");
[$status, $body] = release();
check('fetched, with the newest release', $status == 200 && $body === ['result' => 'fetched', 'latest' => '26.7.12'], [$status, $body]);
check('through upstream\'s launcher, unlocked, with its exit code', fetches() === 1);

check('fresh for 6 hours: nothing sent', release()[1] === ['result' => 'fresh', 'latest' => '26.7.12'] && fetches() === 1);
touch('/tmp/10sense_release.stamp', time() - 6 * 3600 - 60);
check('and fetched again after them', (release()[1]['result'] ?? null) === 'fetched' && fetches() === 2);

forgetFetch();
touch('/tmp/firmware.busy');
check('busy while a firmware job runs', (release()[1]['result'] ?? null) === 'busy' && fetches() === 2);
unlink('/tmp/firmware.busy');

$lock = fopen('/tmp/10sense_release.lock', 'c');
flock($lock, LOCK_EX);
check('busy while another refresh runs', (release('admin')[1]['result'] ?? null) === 'busy' && fetches() === 2);
flock($lock, LOCK_UN);
fclose($lock);

touch('/tmp/firmware.fail');
[, $body] = release();
check('failed when the fetch fails', ($body['result'] ?? null) === 'failed' && fetches() === 3, $body);
check('and tried again on the next call', (release()[1]['result'] ?? null) === 'failed' && fetches() === 4);
unlink('/tmp/firmware.fail');
check('until it works', (release()[1]['result'] ?? null) === 'fetched');

touch('/tmp/configd.fail');
forgetFetch();
check('failed without configd', release()[1] === ['result' => 'failed']);
unlink('/tmp/configd.fail');
