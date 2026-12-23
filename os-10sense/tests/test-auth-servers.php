<?php

/* /api/tensense/auth_servers/* and auth_tester/*, included by test.php. The container has no network. */

function servers(string $action, ?array $body = null, string $user = 'admin'): array
{
    return call($body === null ? 'GET' : 'POST', "auth_servers/{$action}", $user, $body);
}

function serverRows(): array
{
    return servers('search')[1]['rows'] ?? [];
}

function idOf(string $name): string
{
    foreach (serverRows() as $row) {
        if ($row['name'] === $name) {
            return $row['id'];
        }
    }
    return '';
}

echo "authentication servers\n";
check('need the privilege of the legacy page', servers('search', null, 'general')[0] == 403);
check('and so do changes', servers('add', ['server' => []], 'general')[0] == 403);
check('and the tester its own', call('GET', 'auth_tester/servers', 'general')[0] == 403);

[$status, $body] = servers('search');
check(
    'only the local database to begin with',
    $status == 200 && array_column($body['rows'], 'name') === ['Local Database'] &&
        $body['rows'][0]['id'] === 'local' && $body['rows'][0]['editable'] === true,
    $body
);

[, $options] = servers('options');
$types = array_column($options['types'] ?? [], 'type');
check(
    'the types of core are offered, without the local database',
    array_diff(['ldap', 'ldap-totp', 'radius', 'totp'], $types) === [] && !in_array('local', $types),
    $types
);
check('the local groups can be chosen', ($options['groups'] ?? null) === ['admins', 'anywhere', 'elsewhere', 'here'], $options);

echo "authentication servers: the password policy of the local database\n";
$policy = [
    'enable_password_policy_constraints' => '1', 'password_policy_duration' => '90', 'password_policy_length' => '12',
    'password_policy_complexity' => '1', 'password_policy_compliance' => '1',
];
[$status, $body] = servers('get/local');
check('reads the defaults of the legacy form while nothing is stored', $status == 200 && ($body['server'] ?? null) == [
    'type' => 'local', 'name' => 'Local Database',
    'enable_password_policy_constraints' => '0', 'password_policy_duration' => '0', 'password_policy_length' => '8',
    'password_policy_complexity' => '0', 'password_policy_compliance' => '0',
], $body);
check('needs the privilege', servers('get/local', null, 'general')[0] == 403 &&
    servers('set/local', ['server' => $policy], 'general')[0] == 403);
[, $result] = servers('set/local', ['server' => $policy], 'readonly');
check('a read only user cannot change it', ($result['result'] ?? null) !== 'saved' &&
    xml('system/webgui/enable_password_policy_constraints') === null, $result);
[, $result] = servers('validate/local', ['server' => $policy]);
check('validate does not save it', ($result['result'] ?? null) === 'ok' &&
    xml('system/webgui/enable_password_policy_constraints') === null, $result);

[, $result] = servers('set/local', ['server' => ['type' => 'ldap', 'name' => 'renamed'] + $policy]);
$stored = array_map(fn($key) => xml("system/webgui/{$key}"), array_combine(array_keys($policy), array_keys($policy)));
check('stored under the keys of the legacy page', ($result['result'] ?? null) === 'saved' && $stored === $policy, $stored);
check('next to the other settings of the web GUI', xml('system/webgui/protocol') === 'https' &&
    xml('system/webgui/ssl-certref') === 'cert1');
[, $body] = servers('get/local');
check('read back, with the type and the name it had', ($body['server'] ?? null) ==
    ['type' => 'local', 'name' => 'Local Database'] + $policy, $body);

servers('set/local', ['server' => ['enable_password_policy_constraints' => '0'] + $policy]);
check('off, it keeps the rest', xml('system/webgui/enable_password_policy_constraints') === null &&
    xml('system/webgui/password_policy_length') === '12' && xml('system/webgui/password_policy_complexity') === '1');
[, $result] = servers('set/local', ['server' => [
    'enable_password_policy_constraints' => '0', 'password_policy_duration' => '', 'password_policy_length' => '',
] + $policy]);
check('also what was cleared before it was switched off', ($result['result'] ?? null) === 'saved' &&
    xml('system/webgui/password_policy_duration') === '90' && xml('system/webgui/password_policy_length') === '12', $result);

$before = file_get_contents('/conf/config.xml');
[, $result] = servers('set/local', ['server' => ['password_policy_duration' => '60', 'password_policy_length' => '1'] + $policy]);
check('refuses what the legacy form does not offer', array_keys($result['validations'] ?? []) ===
    ['server.password_policy_duration', 'server.password_policy_length'], $result);
[, $result] = servers('set/local', ['server' => ['password_policy_length' => ''] + $policy]);
check('and no length', !empty($result['validations']['server.password_policy_length']), $result);
check('nothing was saved', file_get_contents('/conf/config.xml') === $before);

/* as if edited by hand */
file_put_contents('/conf/config.xml', str_replace(
    '<password_policy_duration>90</password_policy_duration>',
    '<password_policy_duration>60</password_policy_duration>',
    $before
));
[, $result] = servers('set/local', ['server' => ['password_policy_duration' => '60'] + $policy]);
check('a stored value that it does not offer can stay', ($result['result'] ?? null) === 'saved' &&
    xml('system/webgui/password_policy_duration') === '60', $result);

[, $result] = call('POST', 'auth_servers/del/local');
check('the local database cannot be deleted', ($result['result'] ?? null) === 'failed' && idOf('Local Database') === 'local', $result);
[, $result] = servers('add', ['server' => ['type' => 'local', 'name' => 'Another'] + $policy]);
check('nor added', !empty($result['validations']['server.type']), $result);

servers('set/local', ['server' => ['password_policy_duration' => '0', 'password_policy_length' => '8']]);
check('off and "0" remove the keys', array_filter(array_diff(array_keys($policy), ['password_policy_length']),
    fn($key) => xml("system/webgui/{$key}") !== null) === []);

echo "authentication servers: validation\n";
[, $result] = servers('add', ['server' => ['type' => 'ldap', 'name' => 'bad name!', 'host' => 'not a host!']]);
foreach (['name', 'host', 'ldap_port', 'ldap_urltype', 'ldap_protver', 'ldap_scope', 'ldap_attr_user', 'ldap_authcn'] as $field) {
    check("message for {$field}", !empty($result['validations']["server.{$field}"]), $result);
}
[, $result] = servers('add', ['server' => ['type' => 'radius', 'name' => 'r', 'host' => 'radius.example.com', 'radius_srvcs' => 'auth', 'radius_auth_port' => '1812', 'radius_timeout' => '-1']]);
check(
    'RADIUS needs a secret and a positive timeout',
    array_keys($result['validations'] ?? []) === ['server.radius_secret', 'server.radius_timeout'],
    $result
);
[, $result] = servers('add', ['server' => ['type' => 'nonsense', 'name' => 'n']]);
check('an unknown type', !empty($result['validations']['server.type']), $result);
[, $result] = servers('add', ['server' => ['type' => 'radius', 'name' => 'Local Database', 'host' => 'h', 'radius_srvcs' => 'auth', 'radius_auth_port' => '1', 'radius_secret' => 's']]);
check('the local database is taken', !empty($result['validations']['server.name']), $result);
check('nothing was saved', array_column(serverRows(), 'name') === ['Local Database']);

echo "authentication servers: validate\n";
[, $result] = servers('validate', ['server' => ['type' => 'ldap', 'name' => 'x']]);
check('says what add would, without saving', ($result['result'] ?? null) === 'failed' &&
    !empty($result['validations']['server.host']) && array_column(serverRows(), 'name') === ['Local Database'], $result);
check('and needs the privilege', servers('validate', ['server' => []], 'general')[0] == 403);
[, $result] = servers('validate', ['server' => ['type' => 'radius', 'name' => 'ok', 'host' => 'h', 'radius_srvcs' => 'auth', 'radius_auth_port' => '1812', 'radius_secret' => 's']]);
check('a good server is ok, and still not saved', ($result['result'] ?? null) === 'ok' &&
    array_column(serverRows(), 'name') === ['Local Database'], $result);

echo "authentication servers: add, read, change, delete\n";
$ldap = [
    'type' => 'ldap', 'name' => 'Directory', 'host' => 'ldap.example.com', 'ldap_port' => '389',
    'ldap_urltype' => 'TCP - Standard', 'ldap_protver' => '3', 'ldap_scope' => 'subtree',
    'ldap_basedn' => 'dc=example,dc=com', 'ldap_authcn' => 'ou=people,dc=example,dc=com',
    'ldap_attr_user' => 'cn', 'ldap_binddn' => 'cn=bind,dc=example,dc=com', 'ldap_bindpw' => 'hunter2',
    'sync_memberof' => '1', 'sync_default_groups' => ['admins'], 'sync_create_local_users' => '1',
];
[, $result] = servers('add', ['server' => $ldap]);
check('an LDAP server is saved', ($result['result'] ?? null) === 'saved', $result);
check('stored under the keys of the legacy page', xml('system/authserver/ldap_sync_default_groups') === 'admins' &&
    xml('system/authserver/ldap_sync_memberof') === '1' && xml('system/authserver/host') === 'ldap.example.com');
$id = idOf('Directory');
check('it has a refid', $id !== '' && xml('system/authserver/refid') === $id, $id);

[, $body] = servers("get/{$id}");
$server = $body['server'] ?? [];
check('read back as it was written', ($server['host'] ?? null) === 'ldap.example.com' &&
    ($server['sync_default_groups'] ?? null) === ['admins'] && ($server['sync_memberof'] ?? null) === '1' &&
    ($server['ldap_read_properties'] ?? null) === '0', $server);
check('the bind password is never read', !array_key_exists('ldap_bindpw', $server) && ($server['ldap_bindpw_set'] ?? null) === '1', $server);

[, $result] = servers('add', ['server' => $ldap]);
check('a name is used once', !empty($result['validations']['server.name']), $result);

$change = ['ldap_port' => '636', 'ldap_urltype' => 'SSL - Encrypted'] + $ldap;
unset($change['ldap_bindpw']);
$change['name'] = 'renamed';
$change['type'] = 'radius';
[, $result] = servers("set/{$id}", ['server' => $change]);
check('changed', ($result['result'] ?? null) === 'saved' && xml('system/authserver/ldap_port') === '636', $result);
check('without the password, the old one stays', xml('system/authserver/ldap_bindpw') === 'hunter2');
check('type and name stay', xml('system/authserver/name') === 'Directory' && xml('system/authserver/type') === 'ldap');
$change['ldap_binddn'] = '';
servers("set/{$id}", ['server' => $change]);
check('without a DN there are no bind credentials', xml('system/authserver/ldap_binddn') === null &&
    xml('system/authserver/ldap_bindpw') === null);
[, $result] = servers("set/{$id}", ['server' => ['ldap_binddn' => 'cn=x'] + $change]);
unset($change['ldap_binddn']);
check('a DN needs a password', !empty($result['validations']['server.ldap_bindpw']), $result);

[, $result] = servers('add', ['server' => [
    'type' => 'radius', 'name' => 'Radius 1', 'host' => '192.0.2.50', 'radius_secret' => 's3cret',
    'radius_srvcs' => 'both', 'radius_auth_port' => '1812', 'radius_acct_port' => '1813',
]]);
check('a RADIUS server is saved', ($result['result'] ?? null) === 'saved', $result);
check('with the default timeout', xml('system/authserver[name="Radius 1"]/radius_timeout') === '5');
check('and the default protocol', xml('system/authserver[name="Radius 1"]/radius_protocol') === 'PAP');
$radius = idOf('Radius 1');
[, $body] = servers("get/{$radius}");
check('both services read back', ($body['server']['radius_srvcs'] ?? null) === 'both' &&
    ($body['server']['radius_secret_set'] ?? null) === '1' && !array_key_exists('radius_secret', $body['server']), $body);
servers("set/{$radius}", ['server' => ['radius_srvcs' => 'auth', 'radius_auth_port' => '1812', 'host' => '192.0.2.50']]);
check('authentication only drops the accounting port', xml('system/authserver[name="Radius 1"]/radius_acct_port') === null &&
    xml('system/authserver[name="Radius 1"]/radius_secret') === 's3cret');

[, $result] = servers('add', ['server' => ['type' => 'totp', 'name' => 'Tokens', 'otpLength' => '7']]);
check('the fields of a connector are validated by it', !empty($result['validations']['server.otpLength']), $result);
[, $result] = servers('add', ['server' => ['type' => 'totp', 'name' => 'Tokens', 'otpLength' => '8', 'passwordFirst' => '1']]);
check('a server without common fields is saved', ($result['result'] ?? null) === 'saved' &&
    xml('system/authserver[name="Tokens"]/passwordFirst') === '1', $result);

unset($ldap['sync_default_groups'], $ldap['sync_memberof']);
[, $result] = servers('add', ['server' => ['name' => 'Sync', 'sync_create_local_users' => '1'] + $ldap]);
check('creating users needs a group policy', !empty($result['validations']['server.sync_create_local_users']), $result);

check('listed, the local database last', array_column(serverRows(), 'name') === ['Directory', 'Radius 1', 'Tokens', 'Local Database']);
check('delete refuses GET', (servers("del/{$radius}")[1]['result'] ?? null) === 'failed' && idOf('Radius 1') === $radius);
[, $result] = call('POST', "auth_servers/del/{$radius}");
check('deleted', ($result['result'] ?? null) === 'deleted' && idOf('Radius 1') === '', $result);
[, $result] = call('POST', 'auth_servers/del/nothing');
check('an unknown server is a failure', ($result['result'] ?? null) === 'failed', $result);
check('so is reading it', (servers('get/nothing')[1]['result'] ?? null) === 'failed');
[, $result] = call('POST', 'auth_servers/add', 'readonly', ['server' => $ldap]);
check('a read only user cannot add', ($result['result'] ?? null) !== 'saved' && idOf('Directory') !== '' && idOf('Sync') === '', $result);

echo "authentication tester\n";
[, $body] = call('GET', 'auth_tester/servers');
check('lists the servers', ($body['servers'] ?? null) === ['Local Database', 'Directory', 'Tokens'], $body);
[, $result] = call('POST', 'auth_tester/test', 'admin', ['tester' => ['server' => 'nope']]);
check(
    'needs a server, a user and a password',
    array_keys($result['validations'] ?? []) === ['tester.server', 'tester.username', 'tester.password'],
    $result
);
[, $result] = call('POST', 'auth_tester/test', 'admin', ['tester' => ['server' => 'Local Database', 'username' => 'admin', 'password' => 'wrong']]);
check('a wrong password is a result', ($result['result'] ?? null) === 'ok' && ($result['authenticated'] ?? null) === false &&
    !empty($result['errors']), $result);
[, $result] = call('POST', 'auth_tester/test', 'admin', ['tester' => ['server' => 'Local Database', 'username' => 'admin', 'password' => 'secret']]);
check('the right one authenticates', ($result['authenticated'] ?? null) === true, $result);
check('and shows what the user may do', in_array('*', array_column($result['locations'] ?? [], 'uri')) ||
    !empty($result['locations']), $result);
check('and the groups', is_array($result['groups'] ?? null), $result);
[, $result] = call('POST', 'auth_tester/test', 'readonly', ['tester' => ['server' => 'Local Database', 'username' => 'admin', 'password' => 'secret']]);
check('a read only user cannot test', ($result['result'] ?? null) !== 'ok', $result);
