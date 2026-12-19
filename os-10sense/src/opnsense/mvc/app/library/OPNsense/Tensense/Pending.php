<?php

namespace OPNsense\Tensense;

use OPNsense\Core\AppConfig;
use OPNsense\Core\Backend;

/**
 * What has been saved but not yet applied. Kept in a file, because saving and
 * applying are separate requests.
 */
class Pending
{
    /* the configd commands of each apply group, in the order they run */
    private const COMMANDS = [
        /* system_general.php */
        'system' => [
            'service restart timezone',
            'service restart hostname',
            'dns reload',
            'plugins configure dns',
            'plugins configure dhcp',
            'filter reload',
        ],
        /* system_advanced_admin.php */
        'access' => [
            'filter reload',
            'service restart login',
            'dns reload',
            'plugins configure dns',
            'plugins configure dhcp',
            'openssh restart',
        ],
        /* system_advanced_misc.php */
        'hardware' => [
            'dns reload',
            'cron restart',
            'service restart powerd',
            'service restart kernel',
        ],
        /* services_ntpd.php, services_ntpd_gps.php and services_ntpd_pps.php */
        'ntpd' => ['service restart ntpd'],
        'cron' => ['cron restart'],
        /* last: it drops the connection the request came in on, after a delay */
        'webgui' => ['webgui restart 3'],
    ];

    private const DETACHED = ['openssh restart', 'webgui restart 3'];
    /* these succeed without printing anything */
    private const SILENT = ['dns reload'];

    public static function add(array $groups, array $routes): void
    {
        self::update(function (array $pending) use ($groups, $routes) {
            return [
                'groups' => array_values(array_unique(array_merge($pending['groups'], $groups))),
                'routes' => array_values(array_unique(array_merge($pending['routes'], $routes))),
            ];
        });
    }

    /**
     * Runs what is pending. On failure everything stays pending.
     * @return string|null the command that failed
     */
    public static function apply(): ?string
    {
        $taken = ['groups' => [], 'routes' => []];
        self::update(function (array $pending) use (&$taken) {
            $taken = $pending;
            return ['groups' => [], 'routes' => []];
        });

        $backend = new Backend();
        foreach ($taken['routes'] as $address) {
            /* a missing route is not a failure, so the result is ignored, as upstream does */
            $family = str_contains($address, ':') ? 'ipv6' : 'ipv4';
            $backend->configdpRun('interface route del', [$family, $address]);
        }
        $done = [];
        foreach (self::COMMANDS as $group => $commands) {
            if (!in_array($group, $taken['groups'])) {
                continue;
            }
            foreach ($commands as $command) {
                if (isset($done[$command])) {
                    continue;
                }
                $output = $backend->configdRun($command, in_array($command, self::DETACHED));
                if ($output === '' && !in_array($command, self::SILENT)) {
                    try {
                        self::add($taken['groups'], $taken['routes']);
                    } catch (\RuntimeException) {
                        /* the file went away since it was taken: still report which command failed */
                    }
                    return $command;
                }
                $done[$command] = true;
            }
        }
        return null;
    }

    private static function update(callable $change): void
    {
        $file = (new AppConfig())->application->tempDir . '/10sense_pending.json';
        $handle = @fopen($file, 'c+');
        if ($handle === false) {
            /* e.g. created by root after boot while the web GUI runs as wwwonly: a reboot fixes the owner */
            throw new \RuntimeException("cannot open {$file}, check its owner");
        }
        if (!flock($handle, LOCK_EX)) {
            fclose($handle);
            throw new \RuntimeException("cannot lock {$file}");
        }
        $pending = json_decode(stream_get_contents($handle), true) ?: ['groups' => [], 'routes' => []];
        $pending = $change($pending);
        ftruncate($handle, 0);
        rewind($handle);
        $written = fwrite($handle, json_encode($pending));
        fclose($handle);
        if ($written === false) {
            throw new \RuntimeException("cannot write {$file}");
        }
    }
}
