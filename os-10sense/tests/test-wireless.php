<?php

/*
 * Interfaces > Wireless > Status: /api/tensense/wireless/*, included by test.php.
 * make-config.php has the devices, ath0_wlan1 (assigned to opt2), ath0_wlan2 (not
 * applied: ifconfig does not have it) and ath0_wlan3 (a client that is down, and not
 * connected); fake-configd.php what ifconfig prints.
 */

function wireless(string $action, string $method = 'GET', string $user = 'admin'): array
{
    return call($method, "wireless/{$action}", $user);
}

echo "wireless: access\n";
check('needs the privilege of the legacy page', wireless('devices', 'GET', 'general')[0] == 403);
check('and so does a status', wireless('status/ath0_wlan1', 'GET', 'general')[0] == 403);
check('and a scan', wireless('rescan/ath0_wlan1', 'POST', 'general')[0] == 403);
check('the privilege is enough', wireless('devices', 'GET', 'wireless')[0] == 200);

echo "wireless: devices\n";
$devices = wireless('devices')[1]['devices'] ?? null;
check('every device, named by its interface', $devices === [
    ['device' => 'ath0_wlan1', 'mode' => 'hostap', 'interface' => 'opt2', 'label' => 'Office'],
    ['device' => 'ath0_wlan2', 'mode' => 'bss', 'interface' => null, 'label' => null],
    ['device' => 'ath0_wlan3', 'mode' => 'bss', 'interface' => null, 'label' => null],
], $devices);

echo "wireless: status\n";
$status = wireless('status/ath0_wlan1')[1];
check('a device that exists', ($status['present'] ?? null) === true, $status);
$networks = $status['networks'] ?? [];
check('the networks, without the header', count($networks) === 6, $networks);
check('a network', ($networks[0] ?? null) === [
    'ssid' => 'office', 'bssid' => '00:00:5e:00:53:10', 'channel' => '6', 'rate' => '54',
    'signal' => '-41', 'noise' => '-96', 'interval' => '100', 'caps' => 'EPS',
], $networks[0] ?? null);
check('an SSID with spaces', ($networks[1]['ssid'] ?? null) === 'Cafe upstairs 5th floor left', $networks);
check('an SSID that looks like a BSSID and columns', ($networks[2]['ssid'] ?? null) === '00:00:5e:00:53:99    1   11M'
    && ($networks[2]['bssid'] ?? null) === '00:00:5e:00:53:23' && ($networks[2]['channel'] ?? null) === '36', $networks);
check('hidden networks', ($networks[3]['ssid'] ?? null) === '' && ($networks[4]['ssid'] ?? null) === '', $networks);
check('an SSID of full width', ($networks[5]['ssid'] ?? null) === '12345678901234567890123456789012', $networks);
check('without capabilities, not what follows them', ($networks[5]['caps'] ?? null) === '', $networks);
$stations = $status['stations'] ?? [];
check('the stations', $stations === [
    ['address' => '00:00:5e:00:53:a1', 'aid' => '1', 'channel' => '6', 'rate' => '72', 'signal' => '48.5',
        'idle' => '0', 'caps' => 'EPS', 'flags' => 'AQEH'],
    ['address' => '00:00:5e:00:53:b7', 'aid' => '2', 'channel' => '6', 'rate' => '65', 'signal' => '37.0',
        'idle' => '15', 'caps' => '', 'flags' => 'AQE'],
], $stations);
forgetCommands();
$status = wireless('status/ath0_wlan2')[1];
check('a device that is not applied', $status === ['present' => false, 'networks' => [], 'stations' => []], $status);
check('is not asked for', commands() === [], commands());
$status = wireless('status/ath0_wlan3')[1];
check('a client that is not connected', ($status['present'] ?? null) === true
    && count($status['networks'] ?? []) === 1 && ($status['stations'] ?? null) === [], $status);

echo "wireless: scan\n";
forgetCommands();
check('a scan', wireless('rescan/ath0_wlan1', 'POST')[1] === ['result' => 'ok']);
check('runs once', commands() === ["10sense wireless scan 'ath0_wlan1'"], commands());
forgetCommands();
check('not with a device that is down', wireless('rescan/ath0_wlan3', 'POST')[1] === ['result' => 'failed']);
check('nor with one that is not applied', wireless('rescan/ath0_wlan2', 'POST')[1] === ['result' => 'failed']);
check('which run nothing', commands() === [], commands());
check('not with GET', wireless('rescan/ath0_wlan1')[1] === ['result' => 'failed'] && commands() === []);
check('an unknown device', wireless('status/em0')[1] === ['result' => 'failed'] && wireless('rescan/em0', 'POST')[1] === ['result' => 'failed']);
check('never reaches a command', commands() === [], commands());
touch('/tmp/configd.fail');
check('a scan that fails', wireless('rescan/ath0_wlan1', 'POST')[1] === ['result' => 'failed']);
check('a status that fails', wireless('status/ath0_wlan1')[1] === ['result' => 'failed']);
unlink('/tmp/configd.fail');
