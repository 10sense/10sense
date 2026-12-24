<?php

/* HTTP tests of /api/tensense/*. Run through tests/run.sh. */

$failures = 0;

function check(string $name, bool $ok, $got = null): void
{
    global $failures;
    echo ($ok ? '  ok    ' : '  FAIL  ') . $name . "\n";
    if (!$ok) {
        $failures++;
        if ($got !== null) {
            echo '        got: ' . substr(json_encode($got), 0, 400) . "\n";
        }
    }
}

/** @return array{0: int, 1: mixed} status code and decoded body */
function call(string $method, string $action, string $user = 'admin', $body = null, string $secret = 'secret', int $port = 8000): array
{
    $headers = ['Authorization: Basic ' . base64_encode("{$user}-key:{$secret}")];
    if ($method == 'POST') {
        $headers[] = 'Content-Type: application/json';
    }
    $context = stream_context_create(['http' => [
        'method' => $method,
        'header' => implode("\r\n", $headers),
        'content' => $method == 'POST' ? json_encode($body ?? new stdClass()) : null,
        'ignore_errors' => true,
    ]]);
    /* "controller/action", or an action of the settings controller */
    $path = str_contains($action, '/') ? $action : "settings/{$action}";
    $response = @file_get_contents("http://127.0.0.1:{$port}/api/tensense/{$path}", false, $context);
    preg_match('# (\d{3})#', $http_response_header[0], $match);
    return [(int)$match[1], json_decode((string)$response, true)];
}

function get(string $user = 'admin'): array
{
    return call('GET', 'get', $user)[1]['settings'] ?? [];
}

function set(array $settings, string $user = 'admin'): array
{
    return call('POST', 'set', $user, ['settings' => $settings])[1] ?? [];
}

function xml(string $xpath): ?string
{
    $found = simplexml_load_file('/conf/config.xml')->xpath("/opnsense/{$xpath}");
    return empty($found) ? null : (string)$found[0];
}

function selected(array $options): string
{
    return implode(',', array_keys(array_filter($options, fn($o) => !empty($o['selected']))));
}

function commands(): array
{
    return file_exists('/tmp/configd.log') ? file('/tmp/configd.log', FILE_IGNORE_NEW_LINES) : [];
}

function forgetCommands(): void
{
    @unlink('/tmp/configd.log');
}

echo "authentication\n";
check('wrong API secret: 401', call('GET', 'get', 'admin', null, 'wrong')[0] == 401);
check('without the plugin privilege: 403', call('GET', 'get', 'outsider')[0] == 403);

echo "get\n";
[$status, $body] = call('GET', 'get');
check('200 for an admin', $status == 200, [$status, $body]);
$all = $body['settings'] ?? [];

$catalog = json_decode(file_get_contents('/catalog.json'), true)['settings'];
$tabs = [
    'general' => ['identity', 'network', 'appearance'],
    'management' => ['web', 'ssh', 'console'],
    'hardware' => ['performance', 'storage'],
    'authentication' => ['policy'],
];
foreach ($tabs as $page => $names) {
    foreach ($names as $tab) {
        $want = array_keys($catalog[$page][$tab]['fields']);
        $have = array_keys($all[$page][$tab] ?? []);
        sort($want);
        sort($have);
        check("{$page}/{$tab} has exactly the GUI's fields", $want === $have, $have);
    }
}
check('backup/backups has the retention count', array_keys($all['backup']['backups'] ?? []) === ['count']);

$identity = $all['general']['identity'] ?? [];
check('text value', ($identity['hostname'] ?? null) === 'fw', $identity);
check('select is an option list', selected($identity['timezone'] ?? []) === 'Etc/UTC');
check('absent deployment reads as production', selected($identity['deployment'] ?? []) === 'production');
check('DNS servers are one comma separated string', ($all['general']['network']['dnsservers'] ?? null) === '192.0.2.1,192.0.2.2');
check('negated upstream flag reads positively', ($all['management']['web']['http_redirect'] ?? null) === '1');
check('SSH enabled', ($all['management']['ssh']['enablesshd'] ?? null) === '1');
check('multi select', selected($all['management']['web']['webguiinterfaces'] ?? []) === 'lan');

echo "set: saving what was read changes nothing\n";
$echo = [];
foreach ($all as $page => $pageTabs) {
    foreach ($pageTabs as $tab => $fields) {
        foreach ($fields as $name => $value) {
            $echo[$page][$tab][$name] = is_array($value) ? selected($value) : $value;
        }
    }
}
$before = file_get_contents('/conf/config.xml');
$result = set($echo);
check('saved', ($result['result'] ?? null) === 'saved', $result);
check('config.xml untouched', file_get_contents('/conf/config.xml') === $before);

echo "set: validation\n";
$result = set([
    'general' => ['identity' => ['hostname' => 'not valid!', 'timezone' => 'Mars/Olympus'],
                  'network' => ['dnsservers' => 'nonsense']],
    'management' => ['web' => ['webguiport' => '70000'], 'ssh' => ['nope' => '1']],
    'hardware' => ['storage' => ['max_mfs_tmp' => '101', 'use_mfs_tmp' => '1']],
]);
check('failed', ($result['result'] ?? null) === 'failed', $result);
foreach ([
    'general.identity.hostname', 'general.identity.timezone', 'general.network.dnsservers',
    'management.web.webguiport', 'management.ssh.nope', 'hardware.storage.max_mfs_tmp',
] as $path) {
    check("message for {$path}", !empty($result['validations']["settings.{$path}"]));
}
check('nothing saved, not even the valid field', file_get_contents('/conf/config.xml') === $before);
$result = set(['general' => ['identity' => ['hostname' => '']]]);
check('hostname is required', !empty($result['validations']['settings.general.identity.hostname']), $result);
$result = set(['management' => ['web' => ['ssl_ciphers' => 'TLS_AES_256_GCM_SHA384']]]);
check('TLS 1.3 needs its mandatory cipher', !empty($result['validations']['settings.management.web.ssl_ciphers']), $result);

echo "set: methods and read-only users\n";
[, $result] = call('GET', 'set');
check('set refuses GET', ($result['result'] ?? null) === 'failed', $result);
[$status] = call('POST', 'set', 'readonly', ['settings' => ['general' => ['identity' => ['hostname' => 'x']]]]);
check('read-only user may not save', $status >= 400, $status);
[$status] = call('POST', 'reconfigure', 'readonly');
check('nor apply', $status >= 400, $status);
check('still unchanged', file_get_contents('/conf/config.xml') === $before);

echo "validate: the answer of set, saved nowhere\n";
function validate(array $settings, string $user = 'admin'): array
{
    return call('POST', 'settings/validate', $user, ['settings' => $settings])[1] ?? [];
}

$bad = [
    'general' => ['identity' => ['hostname' => 'not valid!', 'timezone' => 'Mars/Olympus'],
                  'network' => ['dnsservers' => 'nonsense']],
    'management' => ['web' => ['webguiport' => '70000'], 'ssh' => ['nope' => '1']],
    'hardware' => ['storage' => ['max_mfs_tmp' => '101', 'use_mfs_tmp' => '1']],
];
forgetCommands();
$checked = validate($bad);
check('failed', ($checked['result'] ?? null) === 'failed', $checked);
check('the messages of set, by the same keys', ($checked['validations'] ?? null) === (set($bad)['validations'] ?? []), $checked);
check('ok for what set would save', (validate(['general' => ['identity' => ['hostname' => 'other']]])['result'] ?? null) === 'ok');
check('ok for nothing', (validate([])['result'] ?? null) === 'ok');
check('hostname is required', !empty(validate(['general' => ['identity' => ['hostname' => '']]])['validations']['settings.general.identity.hostname']));
check('a valid change is not saved', xml('system/hostname') === 'fw');
check('nor applied', commands() === []);
check('config.xml untouched', file_get_contents('/conf/config.xml') === $before);
[, $result] = call('GET', 'settings/validate');
check('validate refuses GET', ($result['result'] ?? null) === 'failed', $result);
[$status] = call('POST', 'settings/validate', 'readonly', ['settings' => ['general' => ['identity' => ['hostname' => 'x']]]]);
check('read-only user may not check', $status >= 400, $status);
[$status] = call('POST', 'settings/validate', 'admin', ['settings' => []], 'wrong');
check('wrong API secret: 401', $status == 401, $status);
$result = validate(['general' => ['identity' => ['hostname' => 'x']]], 'pluginonly');
check('without the field privilege: the message of set', !empty($result['validations']['settings.general.identity.hostname']), $result);

echo "privileges\n";
check('plugin privilege alone shows nothing', get('pluginonly') === []);
$result = set(['general' => ['identity' => ['hostname' => 'x']]], 'pluginonly');
check('plugin privilege alone saves nothing', !empty($result['validations']['settings.general.identity.hostname']), $result);
/* no value-disclosure oracle: submitting the current value is refused the same way */
$result = set(['general' => ['identity' => ['hostname' => 'fw']]], 'pluginonly');
check('the current value is not a shortcut past the privilege check',
    ($result['result'] ?? null) === 'failed' &&
    !empty($result['validations']['settings.general.identity.hostname']), $result);
$mine = get('general');
check('General Setup shows the general page only', array_keys($mine) === ['general'], array_keys($mine));
check('deployment needs Admin Access', !isset($mine['general']['identity']['deployment']));
$result = set(['general' => ['identity' => ['deployment' => 'development']]], 'general');
check('and cannot be saved without it', !empty($result['validations']['settings.general.identity.deployment']), $result);
$result = set(['management' => ['ssh' => ['sshdpermitrootlogin' => '1']]], 'general');
check('management settings are refused too', ($result['result'] ?? null) === 'failed', $result);
check('unchanged', file_get_contents('/conf/config.xml') === $before);

echo "set and reconfigure\n";
forgetCommands();
$result = set(['general' => ['identity' => ['hostname' => 'gate', 'timezone' => 'Europe/Budapest']]], 'general');
check('a permitted user saves', ($result['result'] ?? null) === 'saved', $result);
check('hostname written', xml('system/hostname') === 'gate');
check('time zone written', xml('system/timezone') === 'Europe/Budapest');
check('other settings kept', xml('system/domain') === 'home.arpa' && xml('system/user[name="admin"]/priv') === 'page-all');
check('saving does not apply', commands() === [], commands());

touch('/tmp/configd.fail');
[, $result] = call('POST', 'reconfigure');
check('a failed apply is reported', ($result['status'] ?? null) === 'failed', $result);
unlink('/tmp/configd.fail');
forgetCommands();
[, $result] = call('GET', 'reconfigure');
check('reconfigure refuses GET', ($result['status'] ?? null) === 'failed' && commands() === []);
[, $result] = call('POST', 'reconfigure');
check('retry applies', ($result['status'] ?? null) === 'ok', $result);
check('with the legacy page\'s steps in order', commands() === [
    'service restart timezone', 'service restart hostname', 'dns reload',
    'plugins configure dns', 'plugins configure dhcp', 'filter reload',
], commands());
forgetCommands();
call('POST', 'reconfigure');
check('nothing left to apply', commands() === [], commands());

echo "DNS servers keep their gateways\n";
forgetCommands();
$result = set(['general' => ['network' => ['dnsservers' => '192.0.2.2, 192.0.2.3']]]);
check('saved', ($result['result'] ?? null) === 'saved', $result);
check('gateway moves with its server', xml('system/dnsserver[1]') === '192.0.2.2' && xml('system/dns1gw') === 'WAN_TWO');
check('new server has none', xml('system/dnsserver[2]') === '192.0.2.3' && xml('system/dns2gw') === 'none');
call('POST', 'reconfigure');
check('route of the removed server is deleted', in_array("interface route del 'ipv4' '192.0.2.1'", commands()), commands());

echo "flags\n";
set(['management' => ['web' => ['http_redirect' => '0', 'loglighttpd' => '0']]]);
check('unchecking sets the negated flag', xml('system/webgui/disablehttpredirect') === '1' && xml('syslog/nologlighttpd') === '1');
set(['management' => ['web' => ['http_redirect' => '1', 'loglighttpd' => '1']]]);
check('checking removes it', xml('system/webgui/disablehttpredirect') === null && xml('syslog/nologlighttpd') === null);
set(['general' => ['network' => ['dnsallowoverride' => '0']]]);
check('a flag upstream stores as 0', xml('system/dnsallowoverride') === '0');
set(['general' => ['identity' => ['deployment' => 'development']], 'authentication' => ['policy' => ['user_allow_gen_token' => 'admins']]]);
check('deployment and group list written', xml('system/deployment') === 'development' && xml('system/user_allow_gen_token') === 'admins');
forgetCommands();
call('POST', 'reconfigure');
$run = commands();
check('web GUI restarts last', end($run) === 'webgui restart 3', $run);

require __DIR__ . '/test-ntpd.php';
require __DIR__ . '/test-ppps.php';
require __DIR__ . '/test-wireless.php';
require __DIR__ . '/test-session.php';
require __DIR__ . '/test-account.php';
require __DIR__ . '/test-crash-report.php';
require __DIR__ . '/test-download.php';
require __DIR__ . '/test-restore.php';
require __DIR__ . '/test-auth-servers.php';
require __DIR__ . '/test-noroot.php';

echo $failures == 0 ? "\nall passed\n" : "\n{$failures} failed\n";
exit($failures == 0 ? 0 : 1);
