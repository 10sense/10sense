<?php

/*
 * Interfaces > Point-to-point: /api/tensense/ppps/*, included by test.php. The
 * fixture is in make-config.php: pppoe0 (assigned to opt1), pptp2 (not assigned)
 * and the modem ppp3.
 */

function ppps(string $action, ?array $body = null, string $user = 'admin'): array
{
    return call($body === null ? 'GET' : 'POST', "ppps/{$action}", $user, $body);
}

function pppRow(string $id): ?array
{
    foreach (ppps('search')[1]['rows'] ?? [] as $row) {
        if ($row['id'] === $id) {
            return $row;
        }
    }
    return null;
}

/** The number of empty `<ppp/>` elements in config.xml. */
function emptyPpps(): int
{
    return count(simplexml_load_file('/conf/config.xml')->xpath('/opnsense/ppps/ppp[not(*)]'));
}

/** Puts an empty `<ppp/>` before the links of config.xml, as the fixture has it. */
function addEmptyPpp(): void
{
    $config = new DOMDocument();
    $config->load('/conf/config.xml');
    $ppps = $config->getElementsByTagName('ppps')->item(0);
    $ppps->insertBefore($config->createElement('ppp'), $ppps->firstChild);
    file_put_contents('/conf/config.xml', $config->saveXML());
}

/** A link of config.xml by its device. */
function pppXml(string $id): ?SimpleXMLElement
{
    $found = simplexml_load_file('/conf/config.xml')->xpath("/opnsense/ppps/ppp[if='{$id}']");
    return empty($found) ? null : $found[0];
}

echo "point-to-point: access\n";
check('needs the privilege of the legacy page', ppps('search', null, 'general')[0] == 403);
check('and so do changes', ppps('add', ['ppp' => []], 'general')[0] == 403);
check("and a modem's", ppps('add_modem', ['modem' => []], 'general')[0] == 403);
check('the privilege is enough', ppps('search', null, 'ppp')[0] == 200);

echo "point-to-point: list\n";
check('an empty <ppp/> is no link', !in_array('', array_column(ppps('search')[1]['rows'] ?? [], 'id'), true));
$dsl = pppRow('pppoe0');
check('a link by its device', ($dsl['type'] ?? null) === 'pppoe' && ($dsl['description'] ?? null) === 'DSL uplink', $dsl);
check('its interface', ($dsl['assigned'] ?? null) === 'opt1', $dsl);
$vpn = pppRow('pptp2');
check('ports named by their interfaces, a device and a key alike', ($vpn['links'] ?? null) === 'LAN, WAN', $vpn);
check('a link without an interface', array_key_exists('assigned', $vpn ?? []) && $vpn['assigned'] === null, $vpn);

echo "point-to-point: read\n";
[, $body] = ppps('get/pppoe0');
$form = $body['ppp'] ?? [];
check('the form', ($form['type'] ?? null) === 'pppoe' && ($form['ports'] ?? null) === ['vlan0.7'] && ($form['provider'] ?? null) === 'isp', $form);
check('the password is not read', !isset($form['password']) && ($form['password_set'] ?? null) === '1', $form);
check('the options as "0"/"1"', ($form['tcpmssfix'] ?? null) === '1' && ($form['ondemand'] ?? null) === '0', $form);
check('a value per port', ($form['mtu'] ?? null) === ['1492'], $form);
check('no field of a modem', !array_key_exists('phone', $form) && !array_key_exists('port', $form), $form);
$values = array_column($body['ports'] ?? [], 'value');
check('what it can be on: network devices and VLANs, each once', $values === ['em0', 'em1', 'vlan0.7'], $body['ports'] ?? null);
check('a device named by its interface', array_column($body['ports'] ?? [], 'label') === ['LAN', 'WAN', 'vlan0.7'], $body['ports'] ?? null);
[, $body] = ppps('get/pptp2');
check('values of several ports', ($body['ppp']['localip'] ?? null) === ['10.0.0.1', '10.0.1.1'], $body);
[, $body] = ppps('get');
check('a new one: what it can be on, no form', !isset($body['ppp']) && count($body['ports'] ?? []) === 3, $body);
check('a link that does not exist', ppps('get/pppoe9')[1] === ['result' => 'failed']);
check('a modem is not a link', ppps('get/ppp3')[1] === ['result' => 'failed']);

[, $body] = ppps('get_modem/ppp3');
$form = $body['modem'] ?? [];
check("a modem's form", ($form['port'] ?? null) === '/dev/cuaU0' && ($form['phone'] ?? null) === '*99#' && ($form['apn'] ?? null) === 'internet', $form);
check('its parameters, of its one port', ($form['mtu'] ?? null) === '1500' && ($form['mru'] ?? null) === '', $form);
check('no type, no addresses', !array_key_exists('type', $form) && !array_key_exists('localip', $form), $form);
check('no serial devices in the container', ($body['ports'] ?? null) === [], $body);
check('a link is not a modem', ppps('get_modem/pppoe0')[1] === ['result' => 'failed']);

echo "point-to-point: validation\n";
$result = ppps('validate', ['ppp' => ['type' => 'pptp', 'ports' => ['em0'], 'localip' => ['300.1.1.1'], 'mtu' => ['500']]])[1];
foreach (['username', 'password', 'gateway.0', 'localip.0', 'mtu.0'] as $field) {
    check("message for {$field}", !empty($result['validations']["ppp.{$field}"]), $result);
}
$result = ppps('validate', ['ppp' => ['type' => 'pptp', 'ports' => ['em0', 'em1'], 'username' => 'u', 'password' => 'p',
    'localip' => ['10.0.0.1', ''], 'gateway' => ['10.0.0.2', '10.0.1.2']]])[1];
check("a port's message is its own, by its place", array_keys(array_filter(
    $result['validations'] ?? [], fn($key) => str_starts_with($key, 'ppp.localip'), ARRAY_FILTER_USE_KEY)) === ['ppp.localip.1'], $result);
check('without naming the port', !str_contains($result['validations']['ppp.localip.1'] ?? 'em1', 'em1'), $result);
$result = ppps('validate', ['ppp' => ['type' => 'ppp', 'ports' => ['em0']]])[1];
check('a link is no modem', !empty($result['validations']['ppp.type']), $result);
$result = ppps('validate', ['ppp' => ['type' => 'pppoe', 'ports' => ['/dev/cuaU0'], 'username' => 'u', 'password' => 'p']])[1];
check('a link is on network devices', !empty($result['validations']['ppp.ports']), $result);
$result = ppps('validate', ['ppp' => ['type' => 'pppoe', 'ports' => ['em1'], 'username' => 'u', 'password' => 'p', 'provider' => 'not a name']])[1];
check('the service name is a name', !empty($result['validations']['ppp.provider']), $result);
$result = ppps('validate', ['ppp' => ['type' => 'nonsense']])[1];
check('an unknown type', !empty($result['validations']['ppp.type']), $result);
$result = ppps('validate/pppoe0', ['ppp' => ['type' => 'pptp', 'ports' => ['em1'], 'username' => 'u', 'localip' => ['10.1.1.1'], 'gateway' => ['10.1.1.2']]])[1];
check('an assigned link keeps its type', !empty($result['validations']['ppp.type']), $result);
check('and its password', empty($result['validations']['ppp.password']), $result);
$result = ppps('validate', ['ppp' => ['type' => 'pppoe', 'ports' => ['em1'], 'username' => 'u', 'password' => 'p']])[1];
check('a valid link', ($result['result'] ?? null) === 'ok', $result);
check('validating saves nothing', pppXml('pppoe1') === null);
$result = ppps('validate_modem', ['modem' => ['port' => 'em0', 'mtu' => '500']])[1];
check('a modem needs a serial port', !empty($result['validations']['modem.port']), $result);
check('and a phone number', !empty($result['validations']['modem.phone']), $result);
check("its port's parameters are checked", !empty($result['validations']['modem.mtu']), $result);
check('but no credentials', empty($result['validations']['modem.username']) && empty($result['validations']['modem.password']), $result);
check('a link is not a modem to change', !empty(ppps('validate_modem/pppoe0', ['modem' => ['port' => 'x']])[1]['validations']['modem']));

echo "point-to-point: write\n";
check('checking a form leaves the empty <ppp/>', emptyPpps() === 1, emptyPpps());
forgetCommands();
$result = ppps('add', ['ppp' => [
    'type' => 'pppoe', 'ports' => ['em1'], 'username' => 'new', 'password' => 'pass', 'descr' => 'Second',
    'ondemand' => '1', 'idletimeout' => '60', 'mtu' => ['1480'], 'hostuniq' => 'abc', 'phone' => '*99#',
]])[1];
check('saved under the lowest free ptpid', ($result['result'] ?? null) === 'saved' && ($result['id'] ?? null) === 'pppoe1', $result);
check('and the empty <ppp/> is dropped', emptyPpps() === 0, emptyPpps());
$node = pppXml('pppoe1');
check('as the legacy page stores it', $node !== null && (string)$node->ptpid === '1' && (string)$node->ports === 'em1' &&
    (string)$node->password === base64_encode('pass') && (string)$node->ondemand === '1' && (string)$node->mtu === '1480', $node);
check('the options that are off have no element', $node !== null && !isset($node->tcpmssfix), $node);
check("a modem's field is not stored", $node !== null && !isset($node->phone), $node);
check('a link without an interface is not reconfigured', commands() === [], commands());

forgetCommands();
addEmptyPpp();
$result = ppps('set/pppoe0', ['ppp' => [
    'type' => 'pppoe', 'ports' => ['vlan0.7'], 'username' => 'dsl-user', 'password' => '', 'provider' => '', 'mtu' => ['1452'],
]])[1];
check('saved', ($result['result'] ?? null) === 'saved' && ($result['id'] ?? null) === 'pppoe0', $result);
check('a change drops the empty <ppp/> too', emptyPpps() === 0, emptyPpps());
$node = pppXml('pppoe0');
check('an empty password keeps it', (string)($node->password ?? '') === base64_encode('secret'), $node);
check('the interface on it is reconfigured', commands() === ["interface ppp configure 'opt1'"], commands());

$result = ppps('set/pppoe1', ['ppp' => [
    'type' => 'l2tp', 'ports' => ['em1'], 'username' => 'new', 'localip' => ['10.2.0.1'], 'gateway' => ['10.2.0.2'],
    'subnet' => ['30'], 'remotenet' => ['32'], 'hostuniq' => 'abc',
]])[1];
check('a link without an interface can change its type, which renames it', ($result['id'] ?? null) === 'l2tp1' && pppXml('pppoe1') === null, $result);
check('and its subnets', (string)(pppXml('l2tp1')->subnet ?? '') === '30', pppXml('l2tp1'));
check("and drops PPPoE's fields", !isset(pppXml('l2tp1')->hostuniq), pppXml('l2tp1'));

$result = ppps('add_modem', ['modem' => ['port' => 'em0', 'phone' => '*99#']])[1];
check('a modem is added on a serial device only', ($result['result'] ?? null) === 'failed' && !empty($result['validations']['modem.port']), $result);

echo "point-to-point: a modem\n";
$modem = ['port' => '/dev/cuaU0', 'phone' => '*99#', 'apn' => 'internet', 'apnum' => '1', 'username' => 'mobile', 'mtu' => '1500'];
$result = ppps('set_modem/ppp3', ['modem' => $modem + ['password' => '']])[1];
check('a port the modem has stays valid while its device is gone', ($result['result'] ?? null) === 'saved' && ($result['id'] ?? null) === 'ppp3', $result);
$node = pppXml('ppp3');
check('stored as the legacy page does', $node !== null && (string)$node->type === 'ppp' && (string)$node->ports === '/dev/cuaU0' &&
    (string)$node->mtu === '1500' && isset($node->localip) && (string)$node->localip === '' && !isset($node->subnet), $node);
check('an empty password keeps it', (string)($node->password ?? '') === base64_encode('old'), $node);
$result = ppps('set_modem/ppp3', ['modem' => $modem + ['password' => '', 'password_clear' => '1']])[1];
check('password_clear removes it', ($result['result'] ?? null) === 'saved' && !isset(pppXml('ppp3')->password), pppXml('ppp3'));
$result = ppps('validate/pptp2', ['ppp' => ['type' => 'pptp', 'ports' => ['em0'], 'username' => 'vpn', 'password_clear' => '1',
    'localip' => ['10.0.0.1'], 'gateway' => ['10.0.0.2']]])[1];
check('but not of a link, which requires one', ($result['result'] ?? null) === 'ok' && isset(pppXml('pptp2')->password), $result);

echo "point-to-point: delete\n";
[, $result] = ppps('del/pppoe0', []);
check('not while an interface is assigned to it', ($result['result'] ?? null) === 'failed' && !empty($result['messages']) && pppXml('pppoe0') !== null, $result);
[, $result] = ppps('del/l2tp1', []);
check('deleted', ($result['result'] ?? null) === 'deleted' && pppXml('l2tp1') === null, $result);
check('a link that does not exist', ppps('del/l2tp1', [])[1] === ['result' => 'failed']);
check('a read only user changes nothing', ppps('del/pptp2', [], 'readonly')[0] != 200 && pppXml('pptp2') !== null);

echo "point-to-point: service providers\n";
[$status, $body] = ppps('service_providers');
$countries = $body['countries'] ?? [];
check("core's file, read", $status == 200 && count($countries) > 100, $status);
check('a country by its code, in capitals', !empty($countries) && array_filter($countries, fn($c) => !preg_match('/^[A-Z]{2}$/', $c['code'])) === [], array_column($countries, 'code'));
$providers = array_merge(...array_column($countries, 'providers'));
$plans = array_merge(...array_column($providers, 'plans'));
check('no country without providers, no provider without plans',
    array_filter($countries, fn($c) => empty($c['providers'])) === [] && array_filter($providers, fn($p) => empty($p['plans']) || $p['name'] === '') === []);
check('an access point for each GSM plan, none on CDMA',
    array_filter($plans, fn($p) => $p['cdma'] ? $p['apn'] !== '' : $p['apn'] === '') === [] && in_array(true, array_column($plans, 'cdma'), true));
check('each plan named', array_filter($plans, fn($p) => $p['name'] === '') === []);
