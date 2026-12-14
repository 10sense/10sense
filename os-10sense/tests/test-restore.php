<?php

/* /api/tensense/backup/*, included by test.php. */

function restore(array $input, string $user = 'admin'): array
{
    return call('POST', 'backup/restore', $user, ['restore' => $input])[1] ?? [];
}

/** The current configuration as an upload, after $change. */
function backup(callable $change): string
{
    $xml = simplexml_load_file('/conf/config.xml');
    $change($xml);
    return $xml->asXML();
}

function refused(string $field, array $result): bool
{
    return ($result['result'] ?? null) === 'failed' && isset($result['validations']["restore.{$field}"]);
}

function encrypted(string $data, string $password): string
{
    file_put_contents('/tmp/plain', $data);
    $cipher = shell_exec('openssl enc -e -aes-256-cbc -md sha512 -pbkdf2 -iter 100000 -in /tmp/plain -pass ' .
        escapeshellarg("pass:{$password}") . ' | base64');
    return "---- BEGIN config.xml ----\nVersion: test\nCipher: AES-256-CBC\nPBKDF2: 100000\nHash: SHA512\n\n" .
        $cipher . "---- END config.xml ----\n";
}

echo "restore: access and input\n";
check('needs the privilege of the legacy page', call('GET', 'backup/areas', 'general')[0] == 403);
check('and so does restoring', call('POST', 'backup/restore', 'general')[0] == 403);
[$status, $body] = call('GET', 'backup/areas', 'restorer');
$areas = $body['areas'] ?? [];
check('lists the areas', $status == 200 && ($areas['cert,ca']['value'] ?? null) === 'Certificates' &&
    isset($areas['interfaces']), [$status, $body]);

$before = file_get_contents('/conf/config.xml');
$changed = backup(fn($xml) => $xml->system->hostname = 'restored');
forgetCommands();
check('refuses GET', (call('GET', 'backup/restore')[1]['result'] ?? null) === 'failed');
$result = restore(['content' => $changed], 'readonly');
check('a read only user cannot restore', ($result['result'] ?? null) !== 'saved', $result);
check('a file is required', refused('content', restore(['content' => ''])));
check('not XML', refused('content', restore(['content' => 'hello'])));
check('not an OPNsense file', refused('content', restore(['content' => '<pfsense><system/></pfsense>'])));
check('a file without a system section', refused('content', restore(['content' => '<opnsense><x/></opnsense>'])));
check('unknown area', refused('areas', restore(['content' => $changed, 'areas' => 'nonsense'])));
check('an area the file lacks', refused('areas', restore(['content' => $changed, 'areas' => 'wireless'])));
check('encrypted without a password', refused('password', restore(['content' => encrypted($changed, 'pw')])));
check('wrong password', refused('password', restore(['content' => encrypted($changed, 'pw'), 'password' => 'no'])));
check('none of this changed anything', file_get_contents('/conf/config.xml') === $before && commands() === [], commands());

echo "restore: areas\n";
$upload = backup(function ($xml) {
    $xml->system->hostname = 'restored';
    $xml->cert->descr = 'From the backup';
    $second = $xml->addChild('cert');
    $second->addChild('refid', 'cert2');
    $alias = $xml->addChild('OPNsense')->addChild('Firewall')->addChild('Alias');
    $alias->addChild('note', 'aliases');
});
forgetCommands();
$result = restore(['content' => $upload, 'areas' => 'cert,ca,OPNsense.Firewall.Alias', 'reboot' => '0']);
check('restored', ($result['result'] ?? null) === 'saved', $result);
check('the area is replaced, with every entry', xml('cert[1]/descr') === 'From the backup' && xml('cert[2]/refid') === 'cert2');
check('a nested area is created', xml('OPNsense/Firewall/Alias/note') === 'aliases');
check('the rest is kept', xml('system/hostname') !== 'restored');
check('finished, history kept, no reboot', commands() === ['10sense restore finish'], commands());

echo "restore: everything\n";
$speed = xml('system/serialspeed');
$upload = backup(function ($xml) {
    $xml->system->hostname = 'restored';
    $xml->system->serialspeed = '9600';
    $xml->system->serialusb = '1';
});
forgetCommands();
$result = restore(['content' => encrypted($upload, 'pw'), 'password' => 'pw']);
check('an encrypted file is restored', ($result['result'] ?? null) === 'saved', $result);
check('everything replaced', xml('system/hostname') === 'restored');
check('console settings kept, also the unset ones', xml('system/serialspeed') === $speed && xml('system/serialusb') === null);
check('finishes, clears history, reboots', ($result['rebooting'] ?? null) === '1' &&
    commands() === ['10sense restore finish', 'system flush config_history', 'system reboot'], commands());

forgetCommands();
$result = restore(['content' => $upload, 'keep_console' => '0', 'reboot' => '0', 'flush_history' => '0']);
check('console settings taken from the file', xml('system/serialspeed') === '9600', $result);
check('only finishes', commands() === ['10sense restore finish'], commands());

touch('/tmp/mismatch');
forgetCommands();
$result = restore(['content' => $upload]);
check('missing interfaces: reported, no reboot', ($result['interface_mismatch'] ?? null) === '1' &&
    ($result['rebooting'] ?? null) === '0' && !in_array('system reboot', commands()), $result);
unlink('/tmp/mismatch');

touch('/tmp/configd.fail');
forgetCommands();
$result = restore(['content' => $upload]);
check('a failed finish step: reported, no reboot', ($result['finished'] ?? null) === '0' &&
    !in_array('system reboot', commands()), $result);
unlink('/tmp/configd.fail');
