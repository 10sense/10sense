<?php

/* The lighttpd include file and webgui.sh, against core's web GUI configuration. Run through tests/run-webgui.sh. */

const SCRIPT = '/usr/local/opnsense/scripts/OPNsense/Tensense/webgui.sh';
const INCLUDE_FILE = '/usr/local/opnsense/scripts/OPNsense/Tensense/webgui.conf';
const TARGET = '/usr/local/etc/lighttpd_webgui/conf.d/10sense.conf';
const CONF = '/usr/local/etc/lighttpd_webgui/lighttpd.conf';
const INDEX = '/usr/local/www/10sense/index.html';
const SPA = '<div id="app">';

$failures = 0;

function check(string $name, bool $ok, $got = null): void
{
    global $failures;
    echo ($ok ? '  ok    ' : '  FAIL  ') . $name . "\n";
    if (!$ok) {
        $failures++;
        if ($got !== null) {
            echo '        got: ' . substr(is_string($got) ? $got : json_encode($got), 0, 600) . "\n";
        }
    }
}

/** @return array{0: int, 1: string} exit code and output */
function run(string $command): array
{
    exec($command . ' 2>&1', $output, $code);
    return [$code, implode("\n", $output)];
}

function script(string $action): array
{
    return run(SCRIPT . ' ' . $action);
}

function configOk(): bool
{
    return run('/usr/local/sbin/lighttpd -tt -f ' . CONF)[0] === 0;
}

function restarts(): int
{
    return file_exists('/tmp/configctl.log') ? substr_count(file_get_contents('/tmp/configctl.log'), "webgui restart\n") : 0;
}

/** @return array{status: int, headers: array<string, string>, body: string} */
function fetch(string $path, string $scheme = 'https', array $headers = []): array
{
    $context = stream_context_create([
        'http' => ['ignore_errors' => true, 'follow_location' => 0, 'header' => implode("\r\n", $headers)],
        'ssl' => ['verify_peer' => false, 'verify_peer_name' => false],
    ]);
    $body = @file_get_contents("{$scheme}://127.0.0.1{$path}", false, $context);
    $result = ['status' => 0, 'headers' => [], 'body' => (string)$body];
    foreach ($http_response_header ?? [] as $line) {
        if (preg_match('#^HTTP/\S+ (\d{3})#', $line, $match)) {
            $result['status'] = (int)$match[1];
        } elseif (str_contains($line, ':')) {
            [$name, $value] = explode(':', $line, 2);
            $result['headers'][strtolower($name)] = trim($value);
        }
    }
    return $result;
}

function isSpa(array $response): bool
{
    return $response['status'] == 200 && str_contains($response['body'], SPA) &&
        str_starts_with($response['headers']['content-type'] ?? '', 'text/html');
}

function waitForServer(): bool
{
    for ($i = 0; $i < 50; $i++) {
        if (@fsockopen('127.0.0.1', 443)) {
            return true;
        }
        usleep(100000);
    }
    return false;
}

echo "configuration\n";
check('core\'s configuration passes the check without the include file', configOk());
check('the include file is not active as installed', !file_exists(TARGET));
[, $out] = script('status');
check('status: disabled', json_decode($out, true) === ['enabled' => '0', 'installed' => '1', 'current' => '0'], $out);

echo "enable: refusals\n";
rename(INDEX, INDEX . '.away');
[$code, $out] = script('enable');
check('without the frontend: refused', $code === 1 && !file_exists(TARGET) && str_contains($out, 'not installed'), $out);
rename(INDEX . '.away', INDEX);

$includeFile = file_get_contents(INCLUDE_FILE);
file_put_contents(INCLUDE_FILE, $includeFile . "\nserver.document-root = \"/tmp/\"\n");
[$code, $out] = script('enable');
check('an include file lighttpd rejects: refused', $code === 1 && str_contains($out, 'rejects'), $out);
check('with lighttpd\'s error', str_contains($out, 'Duplicate config variable'), $out);
check('and removed again', !file_exists(TARGET) && !file_exists(TARGET . '.new'));
check('without a restart', restarts() === 0);
check('the configuration still passes', configOk());
file_put_contents(INCLUDE_FILE, $includeFile);

echo "enable\n";
[$code, $out] = script('enable');
check('enabled', $code === 0 && file_get_contents(TARGET) === $includeFile, $out);
check('the web GUI restarted', restarts() === 1);
check('the configuration with the include file passes the check', configOk());
check('lighttpd runs', waitForServer());
[$code, $out] = script('enable');
check('again: nothing to do, no restart', $code === 0 && str_contains($out, 'Already') && restarts() === 1, $out);
[, $out] = script('status');
check('status: enabled', json_decode($out, true) === ['enabled' => '1', 'installed' => '1', 'current' => '1'], $out);

echo "routing\n";
foreach (['/', '/dashboard', '/settings/general/identity', '/login', '/login?url=%2Fdashboard', '/10sense'] as $path) {
    check("{$path}: the SPA", isSpa(fetch($path)), fetch($path));
}
foreach (['/ui/core/dashboard', '/ui/user_portal/x', '/ui/css', '/system_general.php', '/nonexistent.php', '/index.php/x'] as $path) {
    check("{$path}: the SPA, the legacy GUI is unreachable", isSpa(fetch($path)), fetch($path));
}
$api = fetch('/api/x/y/z?q=1');
check('/api/x/y/z?q=1: api.php with the URI intact', $api['body'] === 'API uri=/api/x/y/z?q=1', $api);
check('/api/... gets none of the SPA\'s headers', !isset($api['headers']['content-security-policy']), $api['headers']);
$legacy = fetch('/index.php');
check('/index.php: the legacy login form', $legacy['body'] === 'LEGACY index.php uri=/index.php', $legacy);
$legacy = fetch('/index.php?logout');
check('/index.php?logout: the legacy logout', $legacy['body'] === 'LEGACY index.php uri=/index.php?logout', $legacy);
check('/xmlrpc.php: HA sync', fetch('/xmlrpc.php')['body'] === 'LEGACY xmlrpc.php');
$portal = fetch('/ui/user_portal');
check('/ui/user_portal: the legacy password page', $portal['body'] === 'MVC uri=/ui/user_portal', $portal);
$portal = fetch('/system_usermanager_passwordmg.php');
check('/system_usermanager_passwordmg.php: core 26.7\'s password page', $portal['body'] === 'LEGACY passwordmg', $portal);
$css = fetch('/ui/css/x.css');
check('/ui/css/x.css: the legacy page\'s static file', trim($css['body']) === 'legacy css', $css);
$js = fetch('/javascript/x.js');
check('/javascript/x.js: the legacy page\'s script', trim($js['body']) === 'legacy js', $js);
$redirect = fetch('/api/x/y?q=1', 'http');
check(
    'http://…/api/…: redirected to HTTPS unchanged',
    $redirect['status'] == 301 && ($redirect['headers']['location'] ?? '') === 'https://127.0.0.1/api/x/y?q=1',
    $redirect
);
/* lighttpd rewrites before it redirects: a known limit, see webgui.conf */
$redirect = fetch('/dashboard', 'http');
check(
    'http://…/dashboard: redirected to HTTPS, to the SPA\'s start',
    $redirect['status'] == 301 && ($redirect['headers']['location'] ?? '') === 'https://127.0.0.1/10sense/index.html',
    $redirect
);

echo "caching and headers\n";
$index = fetch('/dashboard');
check('index.html is not cached', ($index['headers']['cache-control'] ?? '') === 'max-age=0', $index['headers']);
$h = $index['headers'];
check('security headers', ($h['x-frame-options'] ?? '') === 'SAMEORIGIN' && ($h['x-content-type-options'] ?? '') === 'nosniff' &&
    ($h['referrer-policy'] ?? '') === 'same-origin' && str_starts_with($h['content-security-policy'] ?? '', "default-src 'self';"), $h);
check('core\'s HSTS header stays', ($h['strict-transport-security'] ?? '') === 'max-age=31536000', $h);

$types = ['js' => 'text/javascript', 'css' => 'text/css'];
foreach ($types as $extension => $type) {
    $file = glob("/usr/local/www/10sense/assets/*.{$extension}")[0];
    $path = substr($file, strlen('/usr/local/www'));
    $asset = fetch($path);
    check("{$path}: the file", $asset['status'] == 200 && $asset['body'] === file_get_contents($file), $asset['status']);
    check("  as {$type}", ($asset['headers']['content-type'] ?? '') === $type, $asset['headers']);
    check('  cached for a year', ($asset['headers']['cache-control'] ?? '') === 'max-age=31536000', $asset['headers']);
    check('  with the security headers', ($asset['headers']['x-content-type-options'] ?? '') === 'nosniff', $asset['headers']);
}
$largest = array_reduce(glob('/usr/local/www/10sense/assets/*.js'), fn($a, $b) => $a !== null && filesize($a) > filesize($b) ? $a : $b);
$gzip = fetch(substr($largest, strlen('/usr/local/www')), 'https', ['Accept-Encoding: gzip']);
check('core\'s compression still applies', ($gzip['headers']['content-encoding'] ?? '') === 'gzip', $gzip['headers']);
$missing = fetch('/10sense/assets/missing-0000.js');
check('a missing asset: 404, not the SPA', $missing['status'] == 404 && !str_contains($missing['body'], SPA), $missing);

$manifest = fetch('/10sense/app.webmanifest');
check(
    'the web app manifest, as application/manifest+json',
    $manifest['status'] == 200 && ($manifest['headers']['content-type'] ?? '') === 'application/manifest+json' &&
        isset(json_decode($manifest['body'], true)['name']),
    $manifest
);

$untyped = [];
$files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator('/usr/local/www/10sense', FilesystemIterator::SKIP_DOTS));
foreach ($files as $file) {
    $type = fetch(substr($file->getPathname(), strlen('/usr/local/www')))['headers']['content-type'] ?? '';
    if ($type === '' || $type === 'application/octet-stream') {
        $untyped[] = $file->getFilename();
    }
}
check('every file of the build has a content type', $untyped === [], $untyped);

echo "check (boot)\n";
[$code] = script('check');
check('a good include file stays', $code === 0 && file_exists(TARGET) && restarts() === 1);
file_put_contents(TARGET, "url.rewrite-once = (\n");
[$code, $out] = script('check');
check('one lighttpd rejects is removed', $code === 1 && !file_exists(TARGET), $out);
check('and the web GUI restarted', restarts() === 2);

echo "disable\n";
script('enable');
waitForServer();
check('enabled again', isSpa(fetch('/')));
[$code, $out] = script('disable');
check('disabled', $code === 0 && !file_exists(TARGET) && str_contains($out, 'legacy'), $out);
check('the web GUI restarted', restarts() === 4);
waitForServer();
$legacy = fetch('/');
check('/ is the legacy GUI again', str_starts_with($legacy['body'], 'LEGACY index.php'), $legacy);
check('/10sense/ is still there but nothing points to it', isSpa(fetch('/10sense/index.html')));
[$code, $out] = script('disable');
check('again: says so, and restarts to be sure', $code === 0 && str_contains($out, 'Already disabled') && restarts() === 5, $out);
[, $out] = script('status');
check('status: disabled', json_decode($out, true) === ['enabled' => '0', 'installed' => '1', 'current' => '0'], $out);

echo "enable: a failed restart rolls back\n";
/* configctl exits 0 but replies non-"OK"; /tmp/webgui.fail forces that reply */
touch('/tmp/webgui.fail');
$before = restarts();
[$code, $out] = script('enable');
check('a failed restart is detected: refused', $code === 1 && str_contains($out, 'did not restart'), $out);
check('the include file is rolled back', !file_exists(TARGET));
check('the restart was attempted', restarts() === $before + 1, restarts());
/* the include file is gone, so a retry runs the restart again rather than "Already enabled" */
[$code, $out] = script('enable');
check(
    'a retry attempts the restart again, not short-circuited as "Already enabled"',
    $code === 1 && !str_contains($out, 'Already') && str_contains($out, 'did not restart') && restarts() === $before + 2,
    $out
);
unlink('/tmp/webgui.fail');
[$code, $out] = script('enable');
check('once the restart works the retry enables', $code === 0 && file_exists(TARGET) && str_contains($out, 'Enabled') && restarts() === $before + 3, $out);
check('lighttpd runs', waitForServer());

echo "disable: a failed restart is reported\n";
touch('/tmp/webgui.fail');
$before = restarts();
[$code, $out] = script('disable');
check(
    'a failed restart during disable: reported, exits non-zero',
    $code === 1 && !file_exists(TARGET) && str_contains($out, 'did not restart') && restarts() === $before + 1,
    $out
);
unlink('/tmp/webgui.fail');

echo $failures == 0 ? "\nall passed\n" : "\n{$failures} failed\n";
exit($failures == 0 ? 0 : 1);
