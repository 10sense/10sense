<?php

/* /api/tensense/backup/download, included by test.php. */

/** @return array [status, content type, Content-Disposition, body] */
function download(array $input = [], string $user = 'admin', string $method = 'POST'): array
{
    $context = stream_context_create(['http' => [
        'method' => $method,
        'header' => "Authorization: Basic " . base64_encode("{$user}-key:secret") . "\r\nContent-Type: application/json",
        'content' => $method == 'POST' ? json_encode(['download' => (object)$input]) : null,
        'ignore_errors' => true,
    ]]);
    $body = (string)file_get_contents('http://127.0.0.1:8000/api/tensense/backup/download', false, $context);
    preg_match('# (\d{3})#', $http_response_header[0], $match);
    $headers = implode("\n", $http_response_header);
    preg_match('/^Content-Type: *(.*)$/mi', $headers, $type);
    preg_match('/^Content-Disposition: *(.*)$/mi', $headers, $disposition);
    return [(int)$match[1], trim($type[1] ?? ''), trim($disposition[1] ?? ''), $body];
}

function decrypted(string $data, string $password): string
{
    preg_match('/\n\n(.*)---- END config.xml ----/s', $data, $match);
    file_put_contents('/tmp/cipher', base64_decode($match[1] ?? ''));
    return (string)shell_exec('openssl enc -d -aes-256-cbc -md sha512 -pbkdf2 -iter 100000 -in /tmp/cipher -pass ' .
        escapeshellarg("pass:{$password}") . ' 2>/dev/null');
}

echo "download\n";
$config = file_get_contents('/conf/config.xml');
check('needs the privilege of the legacy page', download([], 'general')[0] == 403);
check('and the privilege of the plugin', download([], 'outsider')[0] != 200 || !str_contains(download([], 'outsider')[3], '<opnsense'));
check('refuses GET', !str_contains(download([], 'admin', 'GET')[3], '<opnsense'));

forgetCommands();
[$status, $type, $disposition, $body] = download(['rrd' => '0'], 'restorer');
check('sends the configuration as it is', $status == 200 && $body === $config, [$status, substr($body, 0, 200)]);
check('as a file', str_starts_with($type, 'application/octet-stream') &&
    preg_match('/^attachment; filename=config-[A-Za-z0-9._-]+-\d{14}\.xml$/', $disposition) === 1, [$type, $disposition]);
check('without asking for graph data', commands() === [], commands());
check('a read only user may download', download([], 'readonly')[3] === $config);

$body = download(['rrd' => '1'])[3];
$xml = simplexml_load_string($body);
check('includes the graph data', $xml !== false && isset($xml->rrddata->rrddatafile) && isset($xml->system), substr($body, -200));

touch('/tmp/configd.fail');
[, $type, , $body] = download(['rrd' => '1']);
unlink('/tmp/configd.fail');
check('no file without the graph data that was asked for', str_starts_with($type, 'application/json') &&
    (json_decode($body, true)['result'] ?? null) === 'failed', [$type, substr($body, 0, 200)]);

$body = download(['password' => 'p w$\'1'])[3];
check('encrypts', str_starts_with($body, '---- BEGIN config.xml ----') && !str_contains($body, '<opnsense'));
check('and can be decrypted with the password', decrypted($body, 'p w$\'1') === $config);
check('downloading changes nothing', file_get_contents('/conf/config.xml') === $config);
