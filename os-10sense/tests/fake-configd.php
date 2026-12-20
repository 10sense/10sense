<?php

/*
 * Stands in for configd: answers option queries with fixed data, logs every command
 * and reports success. While /tmp/configd.fail exists, actions fail. A few run the
 * plugin's own script, as configd would.
 */
$server = stream_socket_server('unix:///var/run/configd.socket');
/* as configd's: any local user may connect, actions limit themselves with allowed_groups */
chmod('/var/run/configd.socket', 0666);
$answers = [
    /* asked by core's user model while authenticating */
    'system list shells' => [],
    'system list timezones' => ['Etc/UTC' => 'Etc/UTC', 'Europe/Budapest' => 'Europe/Budapest'],
    'system list locales' => ['en_US' => 'English', 'de_DE' => 'German'],
    'system ssl ciphers' => [
        'TLS_AES_128_GCM_SHA256' => ['version' => 'TLSv1.3', 'description' => 'TLS_AES_128_GCM_SHA256'],
        'TLS_AES_256_GCM_SHA384' => ['version' => 'TLSv1.3', 'description' => 'TLS_AES_256_GCM_SHA384'],
    ],
    '10sense restore areas' => [
        'certs' => ['section' => 'cert,ca', 'description' => 'Certificates'],
        'aliases' => ['section' => 'OPNsense.Firewall.Alias', 'description' => 'Aliases'],
    ],
    'openssh query' => [
        'kex' => ['curve25519-sha256'], 'cipher' => ['aes256-ctr'], 'mac' => ['hmac-sha2-256'],
        'key' => ['ssh-ed25519'], 'key-sig' => ['ssh-ed25519'],
    ],
];
while (true) {
    $client = @stream_socket_accept($server, -1);
    if ($client === false) {
        continue;
    }
    $command = ltrim((string)fread($client, 8192), '&');
    if (isset($answers[$command])) {
        $reply = json_encode($answers[$command]);
    } else {
        file_put_contents('/tmp/configd.log', $command . "\n", FILE_APPEND);
        $reply = file_exists('/tmp/configd.fail') ? 'Execute error' : "OK\n";
        if ($command === '10sense backup rrd' && !file_exists('/tmp/configd.fail')) {
            $reply = "\t<rrddata>\n\t\t<rrddatafile/>\n\t</rrddata>\n";
        }
        if ($command === '10sense firmware release' && !file_exists('/tmp/configd.fail')) {
            $reply = (string)shell_exec('/usr/local/opnsense/scripts/OPNsense/Tensense/release.sh');
        }
        if ($command === '10sense restore finish' && !file_exists('/tmp/configd.fail')) {
            $reply = json_encode(['interface_mismatch' => file_exists('/tmp/mismatch')]);
        }
    }
    fwrite($client, $reply . "\0\0\0");
    fclose($client);
}
