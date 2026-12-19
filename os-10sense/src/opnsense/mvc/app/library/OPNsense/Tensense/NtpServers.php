<?php

namespace OPNsense\Tensense;

use OPNsense\Core\Config;
use OPNsense\Firewall\Util;

/**
 * The time servers of the legacy services_ntpd.php, as records.
 *
 * Upstream keeps them as space separated lists: the hosts in system/timeservers
 * and, for each option, the hosts that have it in ntpd/<option>. A server is
 * addressed by its host, which is unique. Without any server, ntpd does not run
 * (ntpd_enabled()).
 */
class NtpServers
{
    /** form name => list under ntpd */
    private const OPTIONS = ['prefer' => 'prefer', 'pool' => 'ispool', 'iburst' => 'iburst', 'noselect' => 'noselect'];

    /** @return list<array{host: string, prefer: string, pool: string, iburst: string, noselect: string}> */
    public function rows(): array
    {
        $lists = $this->lists();
        return array_map(fn(string $host) => $this->record($host, $lists), $lists['hosts']);
    }

    /** @return array<string, string>|null */
    public function read(string $host): ?array
    {
        $lists = $this->lists();
        return in_array($host, $lists['hosts'], true) ? $this->record($host, $lists) : null;
    }

    /**
     * Adds a server ($host is null) or changes one, in place in the list.
     *
     * @return array<string, string> the messages by `server.<field>`, empty when it was written. The caller saves.
     */
    public function write(?string $host, array $input): array
    {
        $lists = $this->lists();
        if ($host !== null && !in_array($host, $lists['hosts'], true)) {
            return ['server' => gettext('This time server does not exist.')];
        }
        $name = is_scalar($input['host'] ?? null) ? trim((string)$input['host']) : '';

        /* the patterns of legacy is_hostname() */
        $hostname = '/^(?:(?:[a-z0-9_]|[a-z0-9_][a-z0-9_\-]*[a-z0-9_])\.)*(?:[a-z0-9_]|[a-z0-9_][a-z0-9_\-]*[a-z0-9_])$/iD';
        if ($name === '') {
            return ['server.host' => gettext('This field is required.')];
        }
        if (!preg_match($hostname, $name) && !Util::isIpAddress($name)) {
            return ['server.host' => gettext('A time server must be a host name or an IP address.')];
        }
        if ($name !== $host && in_array($name, $lists['hosts'], true)) {
            return ['server.host' => gettext('This time server is already in the list.')];
        }

        $position = $host === null ? count($lists['hosts']) : array_search($host, $lists['hosts'], true);
        $lists['hosts'][$position] = $name;
        foreach (array_keys(self::OPTIONS) as $option) {
            $list = array_values(array_diff($lists[$option], [$host ?? '', $name]));
            if ($this->flag($input, $option) || ($option === 'pool' && self::isPool($name))) {
                $list[] = $name;
            }
            $lists[$option] = $list;
        }
        $this->store($lists);
        return [];
    }

    /** @return bool whether there was such a server. The caller saves. */
    public function delete(string $host): bool
    {
        $lists = $this->lists();
        if (!in_array($host, $lists['hosts'], true)) {
            return false;
        }
        foreach ($lists as $key => $list) {
            $lists[$key] = array_values(array_diff($list, [$host]));
        }
        $this->store($lists);
        return true;
    }

    /** A host of the NTP pool project is a pool whatever is stored (services_ntpd.php). */
    public static function isPool(string $host): bool
    {
        return (bool)preg_match('/\.pool\.ntp\.org$/', $host);
    }

    /** @return array<string, string> */
    private function record(string $host, array $lists): array
    {
        $record = ['host' => $host];
        foreach (array_keys(self::OPTIONS) as $option) {
            $on = in_array($host, $lists[$option], true) || ($option === 'pool' && self::isPool($host));
            $record[$option] = $on ? '1' : '0';
        }
        return $record;
    }

    /** @return array<string, list<string>> `hosts` and each option */
    private function lists(): array
    {
        $root = Config::getInstance()->object();
        $split = fn($node) => array_values(array_filter(explode(' ', trim((string)$node)), 'strlen'));
        $lists = ['hosts' => array_values(array_unique($split($root->system->timeservers)))];
        foreach (self::OPTIONS as $option => $key) {
            $lists[$option] = $split($root->ntpd->$key);
        }
        return $lists;
    }

    /** As services_ntpd.php: an empty list removes its element. */
    private function store(array $lists): void
    {
        $root = Config::getInstance()->object();
        $this->put($root->system, 'timeservers', $lists['hosts']);
        if (!isset($root->ntpd)) {
            $root->addChild('ntpd');
        }
        foreach (self::OPTIONS as $option => $key) {
            $this->put($root->ntpd, $key, $lists[$option]);
        }
    }

    private function put(\SimpleXMLElement $parent, string $key, array $list): void
    {
        if (empty($list)) {
            unset($parent->$key);
        } else {
            $parent->$key = implode(' ', $list);
        }
    }

    private function flag(array $input, string $name): bool
    {
        return !empty($input[$name]) && $input[$name] !== 'false';
    }
}
