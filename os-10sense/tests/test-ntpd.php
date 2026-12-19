<?php

/*
 * Services > Network Time: /api/tensense/ntp_servers/* and the ntpd page of the
 * settings endpoint, included by test.php. The fixture is in make-config.php.
 */

function ntpServers(string $action, ?array $body = null, string $user = 'admin'): array
{
    return call($body === null ? 'GET' : 'POST', "ntp_servers/{$action}", $user, $body);
}

function ntpHosts(): array
{
    return array_column(ntpServers('search')[1]['rows'] ?? [], 'host');
}

echo "network time: the GUI's fields\n";
$catalog = json_decode(file_get_contents('/catalog.json'), true)['services']['network_time'];
$ntpd = get()['ntpd'] ?? [];
foreach (['settings', 'gps', 'pps'] as $tab) {
    $want = array_keys($catalog[$tab]['fields'] ?? []);
    $have = array_keys($ntpd[$tab] ?? []);
    sort($want);
    sort($have);
    check("ntpd/{$tab} has exactly the GUI's fields", $want === $have, $have);
}

echo "network time: settings read as the legacy pages show them\n";
$settings = $ntpd['settings'] ?? [];
check('kod is stored backwards', ($settings['kod'] ?? null) === '0' && ($settings['limited'] ?? null) === '1', $settings);
check('noquery is the inverse of an absent query', ($settings['noquery'] ?? null) === '1', $settings);
check('interfaces', selected($settings['interface'] ?? []) === 'lan', $settings);
check('leap seconds decoded', ($settings['leapsec'] ?? null) === "# leap\n", $settings);
$gps = $ntpd['gps'] ?? [];
check('GPS type', selected($gps['type'] ?? []) === 'U-Blox', $gps);
check('NMEA sentences from their bits', selected($gps['nmea'] ?? []) === '1,2', $gps);
check('baud rate', selected($gps['speed'] ?? []) === '16', $gps);
check('an absent GPS prefer means preferred', ($gps['prefer'] ?? null) === '1', $gps);
check('a checkbox stored as "on"', ($gps['flag1'] ?? null) === '1' && ($gps['flag2'] ?? null) === '0', $gps);
check('init commands decoded', ($gps['initcmd'] ?? null) === '$PUBX,40,GGA,1,1,1,1,0,0*5A', $gps);
check('PPS defaults', selected($ntpd['pps']['port'] ?? []) === '' && ($ntpd['pps']['stratum'] ?? null) === '', $ntpd['pps'] ?? null);

echo "network time: settings validation\n";
$result = set(['ntpd' => [
    'settings' => ['orphan' => '16', 'maxclock' => '1'],
    'gps' => ['stratum' => '17', 'fudge1' => 'soon', 'refid' => 'TOOLONG', 'nmea' => '16', 'speed' => '7'],
    'pps' => ['stratum' => '-1', 'refid' => 'a b', 'port' => 'cuau9'],
]]);
foreach ([
    'settings.orphan', 'settings.maxclock', 'gps.stratum', 'gps.fudge1', 'gps.refid', 'gps.nmea', 'gps.speed',
    'pps.stratum', 'pps.refid', 'pps.port',
] as $path) {
    check("message for {$path}", !empty($result['validations']["settings.ntpd.{$path}"]), $result);
}
$result = set(['ntpd' => ['settings' => ['custom_options' => 'tos minsane 1']]], 'ntp');
check('custom options need a full administrator', !empty($result['validations']['settings.ntpd.settings.custom_options']), $result);
check('and are not shown to others', !isset(get('ntp')['ntpd']['settings']['custom_options']));
check('the NTP privilege does not reach the GPS', !isset(get('ntp')['ntpd']['gps']));

echo "network time: settings written as the legacy pages store them\n";
forgetCommands();
$result = set(['ntpd' => [
    'settings' => ['kod' => '1', 'limited' => '0', 'noquery' => '0', 'orphan' => '12', 'leapsec' => "a\r\nb", 'clientmode' => '1'],
    'gps' => ['prefer' => '0', 'noselect' => '1', 'nmea' => '', 'speed' => '0', 'fudge2' => '0.400', 'initcmd' => ''],
    'pps' => ['flag3' => '1', 'refid' => 'DCF'],
]]);
check('saved', ($result['result'] ?? null) === 'saved', $result);
check('kod enabled removes the element, limited disabled sets it', xml('ntpd/kod') === null && xml('ntpd/limited') === '1');
check('queries allowed sets query', xml('ntpd/query') === '1');
check('orphan', xml('ntpd/orphan') === '12');
check('leap seconds base64 with unix line ends', xml('ntpd/leapsec') === base64_encode("a\nb"));
check('client mode as "on"', xml('ntpd/clientmode') === 'on');
check('GPS not preferred stores prefer', xml('ntpd/gps/prefer') === 'on' && xml('ntpd/gps/noselect') === 'on');
check('all sentences and 4800 baud are not stored', xml('ntpd/gps/nmea') === null && xml('ntpd/gps/speed') === null);
check('no init commands', xml('ntpd/gps/initcmd') === null);
check('fudge time', xml('ntpd/gps/fudge2') === '0.400');
check('PPS', xml('ntpd/pps/flag3') === 'on' && xml('ntpd/pps/refid') === 'DCF');
check('the time servers are untouched', xml('system/timeservers') === '0.opnsense.pool.ntp.org time.example.com');
check('saving does not apply', commands() === [], commands());
call('POST', 'reconfigure');
check('applying restarts ntpd and cron', commands() === ['service restart ntpd', 'cron restart'], commands());
set(['ntpd' => ['gps' => ['nmea' => '2,8']]]);
check('NMEA sentences stored as the sum of their bits', xml('ntpd/gps/nmea') === '10');
forgetCommands();
call('POST', 'reconfigure');
check('a GPS change restarts ntpd', commands() === ['service restart ntpd'], commands());

echo "network time: servers\n";
check('need the privilege of the legacy page', ntpServers('search', null, 'general')[0] == 403);
check('and so do changes', ntpServers('add', ['server' => ['host' => 'x.example.com']], 'general')[0] == 403);
check('the NTP privilege may', ntpServers('search', null, 'ntp')[0] == 200);
[, $body] = ntpServers('search');
check('rows in order, with their options', ($body['rows'] ?? null) === [
    ['host' => '0.opnsense.pool.ntp.org', 'prefer' => '0', 'pool' => '1', 'iburst' => '1', 'noselect' => '0'],
    ['host' => 'time.example.com', 'prefer' => '1', 'pool' => '0', 'iburst' => '1', 'noselect' => '0'],
], $body);
[, $body] = ntpServers('get/time.example.com');
check('one server', ($body['server']['prefer'] ?? null) === '1', $body);
check('a missing one fails', (ntpServers('get/nope.example.com')[1]['result'] ?? null) === 'failed');

$before = file_get_contents('/conf/config.xml');
[, $result] = ntpServers('add', ['server' => ['host' => 'not a host!']]);
check('a host name or address', !empty($result['validations']['server.host']), $result);
[, $result] = ntpServers('add', ['server' => ['host' => 'time.example.com']]);
check('not twice', !empty($result['validations']['server.host']), $result);
[, $result] = ntpServers('add', ['server' => ['host' => '']]);
check('required', !empty($result['validations']['server.host']), $result);
[, $result] = ntpServers('validate', ['server' => ['host' => '192.0.2.123', 'iburst' => '1']]);
check('validate: ok, and nothing saved', ($result['result'] ?? null) === 'ok' && file_get_contents('/conf/config.xml') === $before, $result);

forgetCommands();
[, $result] = ntpServers('add', ['server' => ['host' => '192.0.2.123', 'iburst' => '1', 'noselect' => '1']]);
check('added', ($result['result'] ?? null) === 'saved', $result);
check('at the end', xml('system/timeservers') === '0.opnsense.pool.ntp.org time.example.com 192.0.2.123');
check('with its options', xml('ntpd/iburst') === '0.opnsense.pool.ntp.org time.example.com 192.0.2.123' && xml('ntpd/noselect') === '192.0.2.123');
check('ntpd and cron restart at once', commands() === ['service restart ntpd', 'cron restart'], commands());

[, $result] = ntpServers('set/time.example.com', ['server' => ['host' => '1.opnsense.pool.ntp.org', 'prefer' => '0', 'pool' => '0']]);
check('renamed', ($result['result'] ?? null) === 'saved' && ntpHosts() === ['0.opnsense.pool.ntp.org', '1.opnsense.pool.ntp.org', '192.0.2.123'], $result);
check('its options follow', xml('ntpd/prefer') === null && xml('ntpd/iburst') === '0.opnsense.pool.ntp.org 192.0.2.123');
check('a pool.ntp.org host is a pool anyway', xml('ntpd/ispool') === '1.opnsense.pool.ntp.org');
[, $result] = ntpServers('set/192.0.2.123', ['server' => ['host' => '0.opnsense.pool.ntp.org']]);
check('a rename may not take another\'s host', !empty($result['validations']['server.host']), $result);

[, $result] = ntpServers('del/192.0.2.123', []);
check('deleted', ($result['result'] ?? null) === 'deleted' && xml('ntpd/noselect') === null, $result);
check('a missing one fails', (ntpServers('del/192.0.2.123', [])[1]['result'] ?? null) === 'failed');
ntpServers('del/0.opnsense.pool.ntp.org', []);
ntpServers('del/1.opnsense.pool.ntp.org', []);
check('without servers there is no list, which disables NTP', xml('system/timeservers') === null && xml('ntpd/iburst') === null);
[$status] = ntpServers('add', ['server' => ['host' => 'x.example.com']], 'readonly');
check('read-only user may not add', $status >= 400, $status);
