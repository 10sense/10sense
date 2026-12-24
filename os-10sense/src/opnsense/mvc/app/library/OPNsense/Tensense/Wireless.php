<?php

namespace OPNsense\Tensense;

use OPNsense\Core\Backend;
use OPNsense\Core\Config;

/**
 * What the legacy status_wireless.php shows of a wireless device: the networks
 * in range and the stations connected to it, as ifconfig(8) lists them (list_scan
 * and list_stations in FreeBSD's sbin/ifconfig/ifieee80211.c). Only root sees
 * and starts scans, so ifconfig runs through configd.
 */
class Wireless
{
    /** `%-32.32s  <BSSID>  <channel>  <rate>M <signal>:<noise> <interval> <capabilities>`, then more */
    private const NETWORK = '/^(?<ssid>.{32})  (?<bssid>[0-9a-f]{2}(?::[0-9a-f]{2}){5}) +(?<channel>\d+) +(?<rate>\d+)M' .
        ' +(?<signal>-?\d+):(?<noise>-?\d+) +(?<interval>\d+) (?<caps>.{0,4})/s';

    /** `<address> <aid> <channel> <rate>M <signal> <idle> <txseq> <rxseq> <capabilities> <flags>`, then more */
    private const STATION = '/^(?<address>[0-9a-f]{2}(?::[0-9a-f]{2}){5}) +(?<aid>\d+) +(?<channel>\d+) +(?<rate>\d+)M' .
        ' +(?<signal>-?\d+(?:\.\d+)?) +(?<idle>-?\d+) +\d+ +\d+ (?<caps>.{0,4})(?: (?<flags>\S*))?/s';

    /** @return list<array{device: string, mode: string, interface: ?string, label: ?string}> the configured devices */
    public function devices(): array
    {
        $config = Config::getInstance()->object();
        $interfaces = [];
        foreach (isset($config->interfaces) ? $config->interfaces->children() : [] as $key => $interface) {
            $descr = (string)$interface->descr;
            $interfaces[(string)$interface->if] ??= [(string)$key, $descr !== '' ? $descr : strtoupper((string)$key)];
        }
        $devices = [];
        foreach (isset($config->wireless->clone) ? $config->wireless->clone : [] as $clone) {
            $device = (string)$clone->cloneif;
            if ($device !== '') {
                [$interface, $label] = $interfaces[$device] ?? [null, null];
                $devices[] = [
                    'device' => $device, 'mode' => (string)$clone->mode, 'interface' => $interface, 'label' => $label,
                ];
            }
        }
        return $devices;
    }

    /** Whether a device is in the configuration: only such a name may reach a command. */
    public function exists(string $device): bool
    {
        return $device !== '' && in_array($device, array_column($this->devices(), 'device'), true);
    }

    /** @return array{present: bool, networks: list<array>, stations: list<array>}|null null when ifconfig failed */
    public function status(string $device): ?array
    {
        if (self::flags($device) === null) {
            /* saved, but not applied yet */
            return ['present' => false, 'networks' => [], 'stations' => []];
        }
        $backend = new Backend();
        $networks = self::output($backend->configdpRun('10sense wireless networks', [$device]));
        if ($networks === null) {
            return null;
        }
        /* fails for a client that is not connected: the kernel does not know the access point asked for */
        $stations = self::output($backend->configdpRun('10sense wireless stations', [$device])) ?? '';
        return ['present' => true, 'networks' => self::networks($networks), 'stations' => self::stations($stations)];
    }

    /**
     * Scans, and waits for the results, which `status` then has. The kernel refuses
     * to scan while no device of the radio runs, but ifconfig ignores that and
     * lists the last results: so only a device that runs is asked to.
     */
    public function rescan(string $device): bool
    {
        if (!in_array('running', self::flags($device) ?? [], true)) {
            return false;
        }
        return self::output((new Backend())->configdpRun('10sense wireless scan', [$device])) !== null;
    }

    /**
     * The networks of `ifconfig <device> list scan`. The SSID is whatever its owner
     * chose, a BSSID or columns of numbers included, but always 32 characters
     * wide: it is cut off by its width, not looked for.
     *
     * @return list<array<string, string>>
     */
    public static function networks(string $output): array
    {
        $rows = [];
        foreach (explode("\n", $output) as $line) {
            if (preg_match(self::NETWORK, $line, $row)) {
                /* one that cannot be printed is in hex: all zeros is hidden, as an empty one */
                $ssid = rtrim($row['ssid']);
                $rows[] = [
                    'ssid' => preg_match('/^0x0+$/', $ssid) ? '' : $ssid,
                    'bssid' => $row['bssid'],
                    'channel' => $row['channel'],
                    'rate' => $row['rate'],
                    'signal' => $row['signal'],
                    'noise' => $row['noise'],
                    'interval' => $row['interval'],
                    'caps' => trim($row['caps']),
                ];
            }
        }
        return $rows;
    }

    /**
     * The stations of `ifconfig <device> list sta`. Their signal is in dB above
     * the noise, not in dBm as a network's.
     *
     * @return list<array<string, string>>
     */
    public static function stations(string $output): array
    {
        $rows = [];
        foreach (explode("\n", $output) as $line) {
            if (preg_match(self::STATION, $line, $row)) {
                $rows[] = [
                    'address' => $row['address'],
                    'aid' => $row['aid'],
                    'channel' => $row['channel'],
                    'rate' => $row['rate'],
                    'signal' => $row['signal'],
                    'idle' => $row['idle'],
                    'caps' => trim($row['caps']),
                    'flags' => $row['flags'] ?? '',
                ];
            }
        }
        return $rows;
    }

    /** @return list<string>|null a device's flags, e.g. up and running; null when it does not exist (yet) */
    private static function flags(string $device): ?array
    {
        $ifconfig = json_decode((string)(new Backend())->configdRun('interface list ifconfig'), true);
        return isset($ifconfig[$device]) ? $ifconfig[$device]['flags'] ?? [] : null;
    }

    /** What an action printed, null when it failed: then the OK it ends with is missing. */
    private static function output(?string $answer): ?string
    {
        return str_ends_with(rtrim((string)$answer), 'OK') ? $answer : null;
    }
}
