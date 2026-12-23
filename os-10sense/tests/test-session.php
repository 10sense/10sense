<?php

/*
 * /api/tensense/session/get and session requests, included by test.php. The sessions
 * are written straight into PHP's session store, which the test server shares.
 */

/**
 * Reads a session from PHP's session store, the one the test server uses, after
 * replacing its values when given. In a new process: this one has sent output, so
 * it can no longer start a session.
 */
function sessionStore(string $id, ?array $values = null): array
{
    $code = 'session_id($argv[1]); session_start(); ' .
        'if ($argv[2] !== "") { $_SESSION = unserialize(base64_decode($argv[2])); } ' .
        'echo base64_encode(serialize($_SESSION)); session_write_close();';
    $output = shell_exec(sprintf(
        'php -d session.use_cookies=0 -r %s %s %s',
        escapeshellarg($code),
        escapeshellarg($id),
        escapeshellarg($values === null ? '' : base64_encode(serialize($values)))
    ));
    return unserialize(base64_decode((string)$output));
}

/** A session with these values, as the legacy login leaves it. Returns its id. */
function session(array $values): string
{
    $id = bin2hex(random_bytes(16));
    sessionStore($id, $values);
    return $id;
}

function sessionData(string $id): array
{
    return sessionStore($id);
}

/** @return array{0: int, 1: mixed, 2: array} status, decoded body and response headers */
function browser(string $method, string $path, ?string $session, array $headers = [], $body = null): array
{
    if ($session !== null) {
        $headers[] = "Cookie: PHPSESSID={$session}";
    }
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
    }
    $context = stream_context_create(['http' => [
        'method' => $method,
        'header' => implode("\r\n", $headers),
        'content' => $body === null ? null : json_encode($body),
        'ignore_errors' => true,
    ]]);
    $response = @file_get_contents("http://127.0.0.1:8000/api/tensense/{$path}", false, $context);
    preg_match('# (\d{3})#', $http_response_header[0], $match);
    /* session requests get HTML-escaped JSON */
    return [(int)$match[1], json_decode(htmlspecialchars_decode((string)$response), true), $http_response_header];
}

function header_value(array $headers, string $name): ?string
{
    foreach ($headers as $line) {
        if (stripos($line, "{$name}:") === 0) {
            return trim(substr($line, strlen($name) + 1));
        }
    }
    return null;
}

echo "session\n";
/* the settings tests change it */
$hostname = xml('system/hostname');
[$status, $body, $headers] = browser('GET', 'session/get', null);
check('no session: 401', $status == 401, [$status, $body]);
check('with a JSON answer', ($body['status'] ?? null) === 401, $body);
check('and no hostname', !isset($body['hostname']), $body);
check('no CORS headers', header_value($headers, 'Access-Control-Allow-Origin') === null);
check('not cacheable', header_value($headers, 'Cache-Control') === 'no-store', $headers);

$anonymous = session(['last_access' => time()]);
check('a session without a user: 401', browser('GET', 'session/get', $anonymous)[0] == 401);
check('an API key: refused', call('GET', 'session/get')[0] == 400);

$old = time() - 100;
$admin = session(['Username' => 'admin', 'last_access' => $old, 'protocol' => 'https']);
[$status, $body] = browser('GET', 'session/get', $admin);
check('a session: 200', $status == 200, [$status, $body]);
check('with the user', ($body['username'] ?? null) === 'admin', $body);
check('and the hostname', ($body['hostname'] ?? null) === $hostname, $body);
check('and no password change', ($body['password_change_required'] ?? null) === '0', $body);
$token = $body['csrf'] ?? '';
check('a token is created', strlen($token) >= 16, $body);
$stored = sessionData($admin);
check('and kept in the session', ($stored['$PHALCON/CSRF$'] ?? null) === $token, $stored);
check('with its key, as the legacy pages expect', !empty($stored['$PHALCON/CSRF/KEY$']), $stored);
check('last access updated', ($stored['last_access'] ?? 0) > $old, $stored);
[, $again] = browser('GET', 'session/get', $admin);
check('the token stays the same', ($again['csrf'] ?? null) === $token, $again);
[$status] = browser('POST', 'session/get', $admin, ["X-CSRFToken: {$token}"], new stdClass());
check('GET only', $status == 405, $status);

echo "session: CSRF token\n";
$before = file_get_contents('/conf/config.xml');
[$status, $body] = browser('POST', 'settings/set', $admin, [], ['settings' => []]);
check('a POST without the token is refused', $status == 403, [$status, $body]);
[$status, $body] = browser('POST', 'settings/set', $admin, ['X-CSRFToken: wrong'], ['settings' => []]);
check('a wrong token is refused', $status == 403, [$status, $body]);
[$status, $body] = browser('POST', 'settings/set', $admin, ["X-CSRFToken: {$token}"], ['settings' => []]);
check('the returned token is accepted', $status == 200 && ($body['result'] ?? null) === 'saved', [$status, $body]);
check('nothing changed', file_get_contents('/conf/config.xml') === $before);

/* a session from a legacy page that holds a token without its key */
$halfToken = 'legacyToken0123456789';
$half = session(['Username' => 'admin', 'last_access' => time(), '$PHALCON/CSRF$' => $halfToken]);
[, $body] = browser('GET', 'session/get', $half);
$stored = sessionData($half);
check('an existing token is kept', ($body['csrf'] ?? null) === $halfToken, $body);
check('and gets the missing key', ($stored['$PHALCON/CSRF$'] ?? null) === $halfToken &&
    !empty($stored['$PHALCON/CSRF/KEY$']), $stored);

echo "session: privileges and expiry\n";
$outsider = session(['Username' => 'outsider', 'last_access' => time()]);
[$status, $body] = browser('GET', 'session/get', $outsider);
check('a user without the plugin privilege is served', $status == 200 && ($body['username'] ?? null) === 'outsider', [$status, $body]);
check('with the hostname', ($body['hostname'] ?? null) === $hostname, $body);
[$status, $body] = browser('GET', 'settings/get', $outsider);
/* core refuses a session request with a redirect: it sets 403 and a Location header, PHP makes that a 302 */
check('who still cannot use the settings', $status == 302, [$status, $body]);

$forced = session(['Username' => 'admin', 'last_access' => time(), 'user_shouldChangePassword' => true]);
[$status, $body] = browser('GET', 'session/get', $forced);
check('a forced password change is served', $status == 200, [$status, $body]);
check('and reported', ($body['password_change_required'] ?? null) === '1', $body);
check('while the ACL locks the rest', browser('GET', 'settings/get', $forced)[0] == 302);

$expired = session(['Username' => 'admin', 'last_access' => time() - 14401]);
check('an expired session: 401', browser('GET', 'session/get', $expired)[0] == 401);
$recent = session(['Username' => 'admin', 'last_access' => time() - 14000]);
check('just within the default 4 hours: 200', browser('GET', 'session/get', $recent)[0] == 200);

echo "session: access\n";
$access = function (string $user) {
    $id = session(['Username' => $user, 'last_access' => time()]);
    return browser('GET', 'session/get', $id)[1]['access'] ?? null;
};
check('all pages: one pattern', $access('admin') === ['*'], $access('admin'));
check('all pages with another privilege: the same', $access('readonly') === ['*'], $access('readonly'));
check('a restricted user: the patterns of their privilege', $access('outsider') === ['system_general.php*'], $access('outsider'));
$grouped = $access('grouped') ?? [];
check('the user\'s own privileges', in_array('api/ids/*', $grouped, true), $grouped);
check('those of a group', in_array('api/firewall/category/*', $grouped, true), $grouped);
check('of a group limited to this network', in_array('api/monit/status/*', $grouped, true), $grouped);
check('not of one limited to another', !in_array('api/captiveportal/*', $grouped, true), $grouped);
check('a user that is not local: none', $access('ldapuser') === [], $access('ldapuser'));
