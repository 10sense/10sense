<?php

namespace OPNsense\Tensense;

use OPNsense\Core\Backend;
use OPNsense\Core\Config;
use SimpleXMLElement;

/**
 * The point-to-point links of the legacy interfaces_ppps.php: its list, and
 * what every link has, whatever its form (`PppLink` for PPPoE, PPTP and L2TP,
 * `PppModem` for a modem): its place in config.xml, its device and its number.
 *
 * A link is addressed by its device (`if`, e.g. pppoe0), which is its type and
 * its ptpid; the legacy pages use the position in the list. All types share
 * one list and one numbering.
 */
class Ppps
{
    /** The device name patterns of interfaces_virtual_patterns(): not a link's port. */
    private const VIRTUAL = [
        '_stf', '_vlan', '_wlan', 'bridge', 'carp', 'enc', 'gif', 'gre', 'ipfw', 'ipsec', 'l2tp', 'lagg', 'lo',
        'ng', 'ovpnc', 'ovpns', 'pflog', 'pfsync', 'plip', 'ppp', 'pppoe', 'pptp', 'qinq', 'tap', 'tun', 'vlan',
        'vxlan', 'wg',
    ];

    /** @return list<array{id: string, type: string, links: string, description: string, assigned: ?string}> */
    public function rows(): array
    {
        $assigned = $this->assignments();
        $names = $this->portNames();
        $rows = [];
        foreach ($this->nodes() as $node) {
            $id = (string)$node->if;
            $type = (string)$node->type;
            $ports = array_map(
                fn(string $port) => $type !== 'ppp' && isset($names[$port]) ? $names[$port] : $port,
                self::split((string)$node->ports)
            );
            $rows[] = [
                'id' => $id,
                'type' => $type,
                'links' => implode(', ', $ports),
                'description' => (string)$node->descr,
                'assigned' => $assigned[$id] ?? null,
            ];
        }
        return $rows;
    }

    /**
     * @return bool|string true when it was removed, false when there is no such link, or why it stays
     * (an interface is assigned to it). The caller saves.
     */
    public function delete(string $id): bool|string
    {
        $node = $this->find($id);
        if ($node === null) {
            return false;
        }
        if ($this->assignedTo($id) !== null) {
            return gettext('This point-to-point link cannot be deleted because it is still being used as an interface.');
        }
        $element = dom_import_simplexml($node);
        $element->parentNode->removeChild($element);
        return true;
    }

    /** @return string|null the interface that a link is assigned to, e.g. wan */
    public function assignedTo(string $id): ?string
    {
        return $this->assignments()[$id] ?? null;
    }

    /**
     * A link by its device, of one of `$types` when given (a form's), null when there is none.
     *
     * @param list<string>|null $types
     */
    public function find(string $id, ?array $types = null): ?SimpleXMLElement
    {
        if ($id === '') {
            return null;
        }
        foreach ($this->nodes() as $node) {
            if ((string)$node->if === $id) {
                return $types === null || in_array((string)$node->type, $types, true) ? $node : null;
            }
        }
        return null;
    }

    /**
     * Drops the empty `<ppp/>` elements. Core ignores one that is alone, but
     * beside a link it reads it as a device without a name, which the interface
     * assignments then offer.
     */
    public function dropEmpty(): void
    {
        $ppps = $this->config()->ppps;
        $empty = [];
        foreach (isset($ppps->ppp) ? $ppps->ppp : [] as $node) {
            if ($node->count() === 0 && trim((string)$node) === '') {
                $empty[] = dom_import_simplexml($node);
            }
        }
        foreach ($empty as $element) {
            $element->parentNode->removeChild($element);
        }
    }

    /** A new link, under the lowest ptpid that no link has, as interfaces_ptpid_next(). */
    public function create(): SimpleXMLElement
    {
        $used = array_map(fn(SimpleXMLElement $node) => (string)$node->ptpid, $this->nodes());
        $ptpid = 0;
        while (in_array((string)$ptpid, $used, true)) {
            $ptpid++;
        }
        $config = $this->config();
        if (!isset($config->ppps)) {
            $config->addChild('ppps');
        }
        $node = $config->ppps->addChild('ppp');
        $node->addChild('ptpid', (string)$ptpid);
        return $node;
    }

    /**
     * What a PPPoE, PPTP or L2TP link can be on: the network devices and VLANs,
     * each once, named as portNames() does. The value, the device, is what is
     * stored. The legacy form offers each assigned device twice, also by its
     * interface's key; links that have such a key keep it (a link's own ports
     * stay valid).
     *
     * @return list<array{value: string, label: string}>
     */
    public function networkPorts(): array
    {
        $devices = [];
        $ifconfig = json_decode((string)(new Backend())->configdRun('interface list ifconfig'), true);
        foreach (array_keys(is_array($ifconfig) ? $ifconfig : []) as $device) {
            $prefixes = preg_split('/\d+/', (string)$device);
            if (count(array_intersect($prefixes, self::VIRTUAL)) === 0) {
                $devices[(string)$device] = true;
            }
        }
        $vlans = $this->config()->vlans;
        foreach (isset($vlans->vlan) ? $vlans->vlan : [] as $vlan) {
            if ((string)$vlan->vlanif !== '') {
                $devices[(string)$vlan->vlanif] = true;
            }
        }
        $names = $this->portNames();
        return array_map(
            fn($device) => ['value' => (string)$device, 'label' => $names[(string)$device] ?? (string)$device],
            array_keys($devices)
        );
    }

    /**
     * What a modem can be on: the serial devices, each with the description of
     * the modem on it.
     *
     * @return list<array{value: string, label: string}>
     */
    public function serialPorts(): array
    {
        $ports = [];
        foreach ($this->serialDevices() as $device => $descr) {
            $ports[] = ['value' => $device, 'label' => $descr === '' ? $device : "{$device} ({$descr})"];
        }
        return $ports;
    }

    /** @return list<string> the items of a list that config.xml joins with commas */
    public static function split(string $value): array
    {
        return array_values(array_filter(explode(',', $value), fn($item) => $item !== ''));
    }

    /**
     * The links. A configuration can hold an empty `<ppp/>`, as a default one
     * does: it is no link. Writing a link drops it (dropEmpty()).
     *
     * @return list<SimpleXMLElement>
     */
    private function nodes(): array
    {
        $ppps = $this->config()->ppps;
        $nodes = [];
        foreach (isset($ppps->ppp) ? $ppps->ppp : [] as $node) {
            if ((string)$node->if !== '') {
                $nodes[] = $node;
            }
        }
        return $nodes;
    }

    private function config(): SimpleXMLElement
    {
        return Config::getInstance()->object();
    }

    /** @return iterable<string, SimpleXMLElement> the interfaces of config.xml, by key */
    private function interfaces(): iterable
    {
        $interfaces = $this->config()->interfaces;
        return $interfaces instanceof SimpleXMLElement ? $interfaces->children() : [];
    }

    /** @return array<string, string> device => interface (e.g. pppoe0 => wan), of the interfaces that are not virtual */
    private function assignments(): array
    {
        $assigned = [];
        foreach ($this->interfaces() as $key => $interface) {
            if (!isset($interface->virtual) && (string)$interface->if !== '') {
                $assigned[(string)$interface->if] ??= (string)$key;
            }
        }
        return $assigned;
    }

    /**
     * The names of network ports that have one: an enabled interface's
     * description, as every page names it, for its device and for its key
     * (which a port can be, see networkPorts()). That name gives an interface
     * its colour on every page.
     *
     * @return array<string, string>
     */
    private function portNames(): array
    {
        $names = [];
        foreach ($this->interfaces() as $key => $interface) {
            if (!isset($interface->virtual) && isset($interface->enable)) {
                $descr = (string)$interface->descr;
                $names[(string)$key] = $descr !== '' ? $descr : strtoupper((string)$key);
            }
        }
        foreach ($this->interfaces() as $key => $interface) {
            $device = (string)$interface->if;
            if (isset($names[(string)$key]) && $device !== '') {
                $names[$device] ??= $names[(string)$key];
            }
        }
        return $names;
    }

    /**
     * The serial devices, each with the description of the modem on it, as the
     * legacy serial_devices(). Without GLOB_BRACE, which not every libc has.
     *
     * @return array<string, string> device => description
     */
    private function serialDevices(): array
    {
        $devices = [];
        foreach (glob('/dev/cua*') ?: [] as $device) {
            if (preg_match('#^/dev/cua.[0-9](\.[0-9])?$#', $device)) {
                $devices[$device] = '';
            }
        }
        if (empty($devices)) {
            return [];
        }

        $modems = [];
        exec('/sbin/sysctl -qa dev.u3g 2>/dev/null', $lines);
        foreach ($lines as $line) {
            $port = explode('.', $line)[2] ?? '';
            if (!is_numeric($port)) {
                continue;
            }
            if (str_contains($line, '%desc:')) {
                $modems[$port]['descr'] = trim(explode('%desc:', $line, 2)[1]);
            } elseif (str_contains($line, '%pnpinfo:')) {
                foreach (explode(' ', explode('%pnpinfo:', $line, 2)[1]) as $property) {
                    $pair = explode('=', $property);
                    if (count($pair) === 2) {
                        $modems[$port][trim($pair[0])] = trim($pair[1]);
                    }
                }
            }
        }
        foreach (array_keys($devices) as $device) {
            $tty = explode('.', explode('cua', $device)[1])[0];
            foreach ($modems as $modem) {
                if (($modem['ttyname'] ?? null) === $tty) {
                    $devices[$device] = (string)($modem['descr'] ?? '');
                }
            }
        }
        return $devices;
    }
}
