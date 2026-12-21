<?php

/*
 * Interfaces > Point-to-point: /api/tensense/ppps/*, included by test.php. The
 * fixture is in make-config.php: pppoe0 (assigned to opt1) and pptp2 (not assigned).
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

/** A link of config.xml by its device. */
function pppXml(string $id): ?SimpleXMLElement
{
    $found = simplexml_load_file('/conf/config.xml')->xpath("/opnsense/ppps/ppp[if='{$id}']");
    return empty($found) ? null : $found[0];
}

echo "point-to-point: access\n";
check('needs the privilege of the legacy page', ppps('search', null, 'general')[0] == 403);
check('and so do changes', ppps('add', ['ppp' => []], 'general')[0] == 403);
check('the privilege is enough', ppps('search', null, 'ppp')[0] == 200);

echo "point-to-point: list\n";
check('an empty <ppp/> is no link', !in_array('', array_column(ppps('search')[1]['rows'] ?? [], 'id'), true));
$dsl = pppRow('pppoe0');
check('a link by its device', ($dsl['type'] ?? null) === 'pppoe' && ($dsl['description'] ?? null) === 'DSL uplink', $dsl);
check('its interface', ($dsl['assigned'] ?? null) === 'opt1', $dsl);
$vpn = pppRow('pptp2');
check('ports named by their interfaces, a device and a key alike', ($vpn['links'] ?? null) === 'LAN, WAN', $vpn);
check('a link without an interface', array_key_exists('assigned', $vpn ?? []) && $vpn['assigned'] === null, $vpn);

echo "point-to-point: ports\n";
[, $ports] = ppps('ports');
$values = array_column($ports['interface'] ?? [], 'value');
check('network devices and VLANs, each once', $values === ['em0', 'em1', 'vlan0.7'], $values);
check('a device named by its interface', array_column($ports['interface'] ?? [], 'label') === ['LAN', 'WAN', 'vlan0.7'], $ports);
check('no virtual devices', !in_array('lo0', $values) && !in_array('pppoe0', $values), $values);
check('no serial devices in the container', ($ports['serial'] ?? null) === [], $ports);

echo "point-to-point: read\n";
[, $body] = ppps('get/pppoe0');
$form = $body['ppp'] ?? [];
check('the form', ($form['type'] ?? null) === 'pppoe' && ($form['ports'] ?? null) === ['vlan0.7'] && ($form['provider'] ?? null) === 'isp', $form);
check('the password is not read', !isset($form['password']) && ($form['password_set'] ?? null) === '1', $form);
check('the options as "0"/"1"', ($form['tcpmssfix'] ?? null) === '1' && ($form['ondemand'] ?? null) === '0', $form);
check('a value per port', ($form['mtu'] ?? null) === ['1492'], $form);
[, $body] = ppps('get/pptp2');
check('values of several ports', ($body['ppp']['localip'] ?? null) === ['10.0.0.1', '10.0.1.1'], $body);
check('a link that does not exist', ppps('get/pppoe9')[1] === ['result' => 'failed']);

echo "point-to-point: validation\n";
$result = ppps('validate', ['ppp' => ['type' => 'pptp', 'ports' => ['em0'], 'localip' => ['300.1.1.1'], 'mtu' => ['500']]])[1];
foreach (['username', 'password', 'gateway', 'localip', 'mtu'] as $field) {
    check("message for {$field}", !empty($result['validations']["ppp.{$field}"]), $result);
}
$result = ppps('validate', ['ppp' => ['type' => 'ppp', 'ports' => ['em0']]])[1];
check('a modem needs a serial port', !empty($result['validations']['ppp.ports']), $result);
check('and a phone number', !empty($result['validations']['ppp.phone']), $result);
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

echo "point-to-point: write\n";
forgetCommands();
$result = ppps('add', ['ppp' => [
    'type' => 'pppoe', 'ports' => ['em1'], 'username' => 'new', 'password' => 'pass', 'descr' => 'Second',
    'ondemand' => '1', 'idletimeout' => '60', 'mtu' => ['1480'], 'hostuniq' => 'abc', 'phone' => '*99#',
]])[1];
check('saved under the lowest free ptpid', ($result['result'] ?? null) === 'saved' && ($result['id'] ?? null) === 'pppoe1', $result);
$node = pppXml('pppoe1');
check('as the legacy page stores it', $node !== null && (string)$node->ptpid === '1' && (string)$node->ports === 'em1' &&
    (string)$node->password === base64_encode('pass') && (string)$node->ondemand === '1' && (string)$node->mtu === '1480', $node);
check('the options that are off have no element', $node !== null && !isset($node->tcpmssfix), $node);
check('a field of another type is not stored', $node !== null && !isset($node->phone), $node);
check('a link without an interface is not reconfigured', commands() === [], commands());

forgetCommands();
$result = ppps('set/pppoe0', ['ppp' => [
    'type' => 'pppoe', 'ports' => ['vlan0.7'], 'username' => 'dsl-user', 'password' => '', 'provider' => '', 'mtu' => ['1452'],
]])[1];
check('saved', ($result['result'] ?? null) === 'saved' && ($result['id'] ?? null) === 'pppoe0', $result);
$node = pppXml('pppoe0');
check('an empty password keeps it', (string)($node->password ?? '') === base64_encode('secret'), $node);
check('the interface on it is reconfigured', commands() === ["interface ppp configure 'opt1'"], commands());

$result = ppps('set/pppoe1', ['ppp' => [
    'type' => 'l2tp', 'ports' => ['em1'], 'username' => 'new', 'localip' => ['10.2.0.1'], 'gateway' => ['10.2.0.2'],
    'subnet' => ['30'], 'remotenet' => ['32'],
]])[1];
check('a link without an interface can change its type, which renames it', ($result['id'] ?? null) === 'l2tp1' && pppXml('pppoe1') === null, $result);
check('and its subnets', (string)(pppXml('l2tp1')->subnet ?? '') === '30', pppXml('l2tp1'));

echo "point-to-point: a modem's password\n";
$modem = ['type' => 'ppp', 'ports' => ['/dev/cuaU0'], 'phone' => '*99#', 'apn' => 'internet', 'mtu' => ['1500']];
$result = ppps('set/ppp3', ['ppp' => $modem + ['password' => '']])[1];
check('a port the link has stays valid while its device is gone', ($result['result'] ?? null) === 'saved', $result);
check('an empty password keeps it', (string)(pppXml('ppp3')->password ?? '') === base64_encode('old'), pppXml('ppp3'));
$result = ppps('set/ppp3', ['ppp' => $modem + ['password' => '', 'password_clear' => '1']])[1];
check('password_clear removes it', ($result['result'] ?? null) === 'saved' && !isset(pppXml('ppp3')->password), pppXml('ppp3'));
$result = ppps('validate/pptp2', ['ppp' => ['type' => 'pptp', 'ports' => ['em0'], 'username' => 'vpn', 'password_clear' => '1',
    'localip' => ['10.0.0.1'], 'gateway' => ['10.0.0.2']]])[1];
check('but not of a type that requires one', ($result['result'] ?? null) === 'ok', $result);

echo "point-to-point: delete\n";
[, $result] = ppps('del/pppoe0', []);
check('not while an interface is assigned to it', ($result['result'] ?? null) === 'failed' && !empty($result['messages']) && pppXml('pppoe0') !== null, $result);
[, $result] = ppps('del/l2tp1', []);
check('deleted', ($result['result'] ?? null) === 'deleted' && pppXml('l2tp1') === null, $result);
check('a link that does not exist', ppps('del/l2tp1', [])[1] === ['result' => 'failed']);
check('a read only user changes nothing', ppps('del/pptp2', [], 'readonly')[0] != 200 && pppXml('pptp2') !== null);

echo "point-to-point: service providers\n";
$context = stream_context_create(['http' => [
    'header' => 'Authorization: Basic ' . base64_encode('admin-key:secret'),
    'ignore_errors' => true,
]]);
$xml = @file_get_contents('http://127.0.0.1:8000/api/tensense/ppps/service_providers', false, $context);
check('core\'s file, as it is', is_string($xml) && str_contains($xml, '<serviceproviders') && str_contains($xml, '<country code='), substr((string)$xml, 0, 200));
