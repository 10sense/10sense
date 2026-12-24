<?php

/*
 * Stands in for configd: answers option queries with fixed data, logs every command
 * and reports success. While /tmp/configd.fail exists, actions fail.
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
    /* the network devices, as interface list ifconfig: a point-to-point link's choice of ports */
    'interface list ifconfig' => [
        'ath0_wlan1' => ['macaddr' => '00:00:5e:00:53:10', 'flags' => ['up', 'running']],
        'ath0_wlan3' => ['macaddr' => '00:00:5e:00:53:12', 'flags' => ['broadcast']],
        'em0' => ['macaddr' => '00:00:5e:00:53:00', 'flags' => ['up']],
        'em1' => ['macaddr' => '00:00:5e:00:53:01', 'flags' => ['up']],
        'lo0' => ['macaddr' => '', 'flags' => ['loopback']],
        'pppoe0' => ['macaddr' => '', 'flags' => ['pointopoint']],
        'vlan0.7' => ['macaddr' => '00:00:5e:00:53:01', 'flags' => ['up'], 'vlan' => ['tag' => '7']],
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
/* what ifconfig prints, in the format of FreeBSD's sbin/ifconfig/ifieee80211.c */
$network = fn(string $ssid, string $rest) => sprintf("%-32.32s  %s\n", $ssid, $rest);
$texts = [
    "10sense wireless networks 'ath0_wlan1'" =>
        $network('SSID/MESH ID', 'BSSID              CHAN RATE    S:N     INT CAPS') .
        $network('office', '00:00:5e:00:53:10    6   54M  -41:-96   100 EPS  RSN HTCAP WME') .
        $network('Cafe upstairs 5th floor left', '00:00:5e:00:53:22   11   54M  -63:-96   100 EP   RSN') .
        $network('00:00:5e:00:53:99    1   11M', '00:00:5e:00:53:23   36  300M  -70:-95   100 E    WPA') .
        $network('', '00:00:5e:00:53:31    1   54M  -70:-96   100 EPS  RSN') .
        $network('0x000000', '00:00:5e:00:53:32    1   54M  -71:-96  1024 EPS') .
        $network('12345678901234567890123456789012', '00:00:5e:00:53:33    1   54M  -72:-96   100      RSN') . "OK\n",
    "10sense wireless stations 'ath0_wlan1'" =>
        "ADDR               AID CHAN RATE RSSI IDLE  TXSEQ  RXSEQ CAPS FLAG        \n" .
        "00:00:5e:00:53:a1    1    6  72M 48.5    0   1201  43210 EPS  AQEH         RSN WME\n" .
        "00:00:5e:00:53:b7    2    6  65M 37.0   15     12      0      AQE          RSN\nOK\n",
    /* a client that is not connected: ifconfig cannot list its access point */
    "10sense wireless networks 'ath0_wlan3'" => $network('office', '00:00:5e:00:53:10    6   54M  -41:-96   100 EPS') . "OK\n",
    "10sense wireless stations 'ath0_wlan3'" => 'Execute error',
];
while (true) {
    $client = @stream_socket_accept($server, -1);
    if ($client === false) {
        continue;
    }
    $command = ltrim((string)fread($client, 8192), '&');
    if (isset($texts[$command]) && !file_exists('/tmp/configd.fail')) {
        $reply = $texts[$command];
    } elseif (isset($answers[$command])) {
        $reply = json_encode($answers[$command]);
    } else {
        file_put_contents('/tmp/configd.log', $command . "\n", FILE_APPEND);
        $reply = file_exists('/tmp/configd.fail') ? 'Execute error' : "OK\n";
        if ($command === '10sense backup rrd' && !file_exists('/tmp/configd.fail')) {
            $reply = "\t<rrddata>\n\t\t<rrddatafile/>\n\t</rrddata>\n";
        }
        if ($command === '10sense restore finish' && !file_exists('/tmp/configd.fail')) {
            $reply = json_encode(['interface_mismatch' => file_exists('/tmp/mismatch')]);
        }
    }
    fwrite($client, $reply . "\0\0\0");
    fclose($client);
}
