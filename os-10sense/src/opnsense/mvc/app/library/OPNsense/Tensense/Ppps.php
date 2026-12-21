<?php

namespace OPNsense\Tensense;

use OPNsense\Core\AppConfig;
use OPNsense\Core\Backend;
use OPNsense\Core\Config;
use OPNsense\Firewall\Util;
use SimpleXMLElement;

/**
 * The point-to-point links of the legacy interfaces_ppps.php: what its list
 * shows, and what interfaces_ppps_edit.php reads and saves.
 *
 * A link is addressed by its device (`if`, e.g. pppoe0), which is its type and
 * its ptpid; the legacy pages use the position in the list. The form is flat.
 * Its field names are the legacy form's, with `pin_wait` and `connect_timeout`
 * for `pin-wait` and `connect-timeout`. The values of each link (`localip`,
 * `subnet`, `gateway`, `remotenet`, `bandwidth`, `mtu`, `mru`, `mrru`) are
 * lists in the order of `ports`, as config.xml joins them with commas.
 *
 * The password is never read: `password_set` says whether there is one, and an
 * empty one on write keeps it. A modem's, which is optional, goes with
 * `password_clear`, as the legacy form stores the field as it is.
 */
class Ppps
{
    public const TYPES = ['ppp', 'pppoe', 'pptp', 'l2tp'];

    /** The values of each link, in the order of `ports`. */
    private const LINK_FIELDS = ['localip', 'subnet', 'gateway', 'remotenet', 'bandwidth', 'mtu', 'mru', 'mrru'];
    /** Of those, the addresses: not stored for a modem (PPP), whose form has none. */
    private const ADDRESS_FIELDS = ['localip', 'subnet', 'gateway', 'remotenet'];
    /** form name => key in config.xml */
    private const TEXT_FIELDS = [
        'descr' => 'descr',
        'username' => 'username',
        'idletimeout' => 'idletimeout',
        'provider' => 'provider',
        'hostuniq' => 'hostuniq',
        'phone' => 'phone',
        'apn' => 'apn',
        'apnum' => 'apnum',
        'simpin' => 'simpin',
        'pin_wait' => 'pin-wait',
        'connect_timeout' => 'connect-timeout',
    ];
    private const FLAGS = ['ondemand', 'vjcomp', 'tcpmssfix', 'shortseq', 'acfcomp', 'protocomp'];
    /** The device name patterns of interfaces_virtual_patterns(): not a link's port. */
    private const VIRTUAL = [
        '_stf', '_vlan', '_wlan', 'bridge', 'carp', 'enc', 'gif', 'gre', 'ipfw', 'ipsec', 'l2tp', 'lagg', 'lo',
        'ng', 'ovpnc', 'ovpns', 'pflog', 'pfsync', 'plip', 'ppp', 'pppoe', 'pptp', 'qinq', 'tap', 'tun', 'vlan',
        'vxlan', 'wg',
    ];

    /** @var array{serial: list<array>, interface: list<array>}|null */
    private ?array $ports = null;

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
                $this->split((string)$node->ports)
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

    /** @return array<string, mixed>|null the form of a link, null when there is none by that device */
    public function read(string $id): ?array
    {
        $node = $this->find($id);
        if ($node === null) {
            return null;
        }
        $ppp = [
            'if' => (string)$node->if,
            'type' => (string)$node->type,
            'ports' => $this->split((string)$node->ports),
            'password_set' => (string)$node->password === '' ? '0' : '1',
            'initstr' => base64_decode((string)$node->initstr),
        ];
        foreach (self::TEXT_FIELDS as $name => $key) {
            $ppp[$name] = (string)$node->$key;
        }
        foreach (self::FLAGS as $flag) {
            $ppp[$flag] = isset($node->$flag) && (string)$node->$flag !== '' ? '1' : '0';
        }
        $count = count($ppp['ports']);
        foreach (self::LINK_FIELDS as $field) {
            /* one value per port: an older entry may have fewer */
            $values = explode(',', (string)$node->$field);
            $ppp[$field] = array_map(fn(int $i) => $values[$i] ?? '', $count > 0 ? range(0, $count - 1) : []);
        }
        return $ppp;
    }

    /**
     * Adds a link ($id is null) or changes one. A link that an interface is
     * assigned to keeps its type: the type names its device, which the
     * assignment refers to.
     *
     * @param array<string, mixed> $input the form
     * @param string|null $device set to the link's device once it is written: a new type renames it
     * @return array<string, string> the messages by `ppp.<field>`, empty when it was written. The caller saves.
     */
    public function write(?string $id, array $input, ?string &$device = null): array
    {
        $node = $id === null ? null : $this->find($id);
        if ($id !== null && $node === null) {
            return ['ppp' => gettext('This point-to-point link does not exist.')];
        }
        $errors = $this->validate($node, $input);
        if (!empty($errors)) {
            return $errors;
        }

        $type = $this->text($input, 'type');
        if ($node === null) {
            $node = $this->root()->addChild('ppp');
            $node->addChild('ptpid', (string)$this->nextPtpid());
        }
        $this->apply($node, $type, $input);
        $device = (string)$node->if;
        return [];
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
     * What a link can be on: the serial devices for a modem (PPP), and the
     * network devices and VLANs for the others, each once, named as
     * portNames() does. The value, the device, is what is stored. The legacy
     * form offers each assigned device twice, also by its interface's key;
     * links that have such a key keep it (validate() allows a link's ports).
     *
     * @return array{serial: list<array{value: string, label: string}>, interface: list<array{value: string, label: string}>}
     */
    public function ports(): array
    {
        if ($this->ports !== null) {
            return $this->ports;
        }
        $serial = [];
        foreach ($this->serialDevices() as $device => $descr) {
            $serial[] = ['value' => $device, 'label' => $descr === '' ? $device : "{$device} ({$descr})"];
        }

        $interface = [];
        $ifconfig = json_decode((string)(new Backend())->configdRun('interface list ifconfig'), true);
        foreach (array_keys(is_array($ifconfig) ? $ifconfig : []) as $device) {
            $prefixes = preg_split('/\d+/', (string)$device);
            if (count(array_intersect($prefixes, self::VIRTUAL)) > 0) {
                continue;
            }
            $interface[(string)$device] = true;
        }
        $vlans = $this->config()->vlans;
        foreach (isset($vlans->vlan) ? $vlans->vlan : [] as $vlan) {
            $device = (string)$vlan->vlanif;
            if ($device !== '') {
                $interface[$device] = true;
            }
        }
        $names = $this->portNames();
        $options = [];
        foreach (array_keys($interface) as $device) {
            $device = (string)$device;
            $options[] = ['value' => $device, 'label' => $names[$device] ?? $device];
        }
        return $this->ports = ['serial' => $serial, 'interface' => $options];
    }

    /** @return string|null core's database of mobile broadband providers, null without it */
    public static function serviceProviders(): ?string
    {
        $file = (new AppConfig())->application->contribDir . '/mobile-broadband-provider-info/serviceproviders.xml';
        $content = @file_get_contents($file);
        return $content === false || $content === '' ? null : $content;
    }

    /** @return array<string, string> */
    private function validate(?SimpleXMLElement $node, array $input): array
    {
        $errors = [];
        $error = function (string $field, string $message) use (&$errors) {
            $errors["ppp.{$field}"] ??= $message;
        };
        $required = gettext('This field is required.');

        $type = $this->text($input, 'type');
        if (!in_array($type, self::TYPES, true)) {
            $error('type', gettext('Please choose a Link Type.'));
            return $errors;
        }
        if ($node !== null && $type !== (string)$node->type && $this->assignedTo((string)$node->if) !== null) {
            $error('type', gettext('The type of a link that an interface is assigned to cannot change.'));
        }

        $ports = $this->listOf($input, 'ports');
        if (empty($ports)) {
            $error('ports', $required);
        } else {
            $offered = array_column($this->ports()[$type === 'ppp' ? 'serial' : 'interface'], 'value');
            /* a port the link has stays valid while its device is gone, e.g. a modem unplugged */
            if ($node !== null && $type === (string)$node->type) {
                $offered = array_merge($offered, $this->split((string)$node->ports));
            }
            foreach ($ports as $port) {
                if (!in_array($port, $offered, true)) {
                    $error('ports', sprintf(gettext('%s cannot be a link of this type.'), $port));
                }
            }
            if ($type === 'ppp' && count($ports) > 1) {
                $error('ports', gettext('Multilink connections (MLPPP) using the PPP link type is not currently supported. Please select only one Link Interface.'));
            }
        }

        /* the required fields of each type, as the legacy page */
        $keepsPassword = $node !== null && (string)$node->password !== '' && !$this->clearsPassword($type, $input);
        if ($type === 'ppp') {
            if ($this->text($input, 'phone') === '') {
                $error('phone', $required);
            }
        } else {
            if ($this->text($input, 'username') === '') {
                $error('username', $required);
            }
            if ($this->secret($input, 'password') === '' && !$keepsPassword) {
                $error('password', $required);
            }
        }
        if (in_array($type, ['pptp', 'l2tp'], true) && $this->flag($input, 'ondemand') && $this->text($input, 'idletimeout') === '') {
            $error('idletimeout', $required);
        }

        $provider = $this->text($input, 'provider');
        /* the pattern of legacy is_domain() */
        $domain = '/^(?:(?:[a-z0-9]|[a-z0-9][a-z0-9\-]*[a-z0-9])\.)*(?:[a-z0-9]|[a-z0-9][a-z0-9\-]*[a-z0-9])$/i';
        if ($type === 'pppoe' && $provider !== '' && !preg_match($domain, $provider)) {
            $error('provider', gettext('The Service name contains invalid characters.'));
        }
        foreach (['idletimeout', 'apnum', 'pin_wait', 'connect_timeout'] as $field) {
            $value = $this->text($input, $field);
            if ($value !== '' && !ctype_digit($value)) {
                $error($field, gettext('This must be a whole number.'));
            }
        }

        foreach (array_keys(self::TEXT_FIELDS) as $field) {
            if (strpbrk($this->text($input, $field), "\n\r") !== false) {
                $error($field, gettext('This field contains invalid characters.'));
            }
        }
        foreach (['password', 'initstr'] as $field) {
            if (strpbrk($this->secret($input, $field), "\n\r") !== false) {
                $error($field, gettext('This field contains invalid characters.'));
            }
        }

        foreach ($ports as $i => $port) {
            $value = fn(string $field) => $this->listOf($input, $field, false)[$i] ?? '';
            if ($type !== 'ppp') {
                foreach (['localip' => gettext('A valid local IP address must be specified for %s.'),
                          'gateway' => gettext('A valid gateway IP address must be specified for %s.')] as $field => $message) {
                    $address = $value($field);
                    if ($address === '' && in_array($type, ['pptp', 'l2tp'], true)) {
                        $error($field, sprintf($message, $port));
                    } elseif ($address !== '' && !Util::isIpAddress($address)) {
                        $error($field, sprintf($message, $port));
                    }
                }
                foreach (['subnet', 'remotenet'] as $field) {
                    $bits = $value($field);
                    if ($bits !== '' && (!ctype_digit($bits) || (int)$bits > 32)) {
                        $error($field, sprintf(gettext('The subnet for %s must be from 0 to 32.'), $port));
                    }
                }
            }
            foreach (['bandwidth' => gettext('The bandwidth value for %s must be an integer.'),
                      'mtu' => gettext('The MTU for %s must be an integer.'),
                      'mru' => gettext('The MRU for %s must be an integer.'),
                      'mrru' => gettext('The MRRU for %s must be an integer.')] as $field => $message) {
                $number = $value($field);
                if ($number !== '' && !ctype_digit($number)) {
                    $error($field, sprintf($message, $port));
                }
            }
            foreach (['mtu' => gettext('The MTU for %s must be greater than 576 bytes.'),
                      'mru' => gettext('The MRU for %s must be greater than 576 bytes.')] as $field => $message) {
                $number = $value($field);
                if ($number !== '' && ctype_digit($number) && (int)$number < 576) {
                    $error($field, sprintf($message, $port));
                }
            }
        }
        return $errors;
    }

    /** What interfaces_ppps_edit.php stores: an option that is not set has no element. */
    private function apply(SimpleXMLElement $node, string $type, array $input): void
    {
        $this->set($node, 'type', $type);
        $this->set($node, 'if', $type . (string)$node->ptpid);
        $ports = $this->listOf($input, 'ports');
        $this->set($node, 'ports', implode(',', $ports));

        /* an empty password keeps the stored one, unless a modem's, which is optional, is dropped */
        $password = $this->secret($input, 'password');
        if ($password !== '') {
            $this->set($node, 'password', base64_encode($password));
        } elseif ($this->clearsPassword($type, $input)) {
            unset($node->password);
        }

        $this->set($node, 'username', $this->text($input, 'username'));
        foreach (['idletimeout', 'descr'] as $field) {
            $this->setOrDrop($node, self::TEXT_FIELDS[$field], $this->text($input, $field));
        }

        /* the fields of the other types go */
        foreach (['provider', 'hostuniq', 'phone', 'apn', 'apnum', 'simpin', 'pin_wait', 'connect_timeout'] as $field) {
            unset($node->{self::TEXT_FIELDS[$field]});
        }
        unset($node->initstr);
        if ($type === 'ppp') {
            $initstr = $this->secret($input, 'initstr');
            if ($initstr !== '') {
                $this->set($node, 'initstr', base64_encode($initstr));
            }
            $this->set($node, 'phone', $this->text($input, 'phone'));
            /* the PIN and the APN come with their wait and number */
            if ($this->text($input, 'simpin') !== '') {
                $this->set($node, 'simpin', $this->text($input, 'simpin'));
                $this->set($node, 'pin-wait', $this->text($input, 'pin_wait'));
            }
            if ($this->text($input, 'apn') !== '') {
                $this->set($node, 'apn', $this->text($input, 'apn'));
                $this->set($node, 'apnum', $this->text($input, 'apnum'));
            }
            $this->setOrDrop($node, 'connect-timeout', $this->text($input, 'connect_timeout'));
        } elseif ($type === 'pppoe') {
            $this->set($node, 'provider', $this->text($input, 'provider'));
            $this->setOrDrop($node, 'hostuniq', $this->text($input, 'hostuniq'));
        }

        foreach (self::FLAGS as $flag) {
            if ($this->flag($input, $flag)) {
                $this->set($node, $flag, '1');
            } else {
                unset($node->$flag);
            }
        }

        foreach (self::LINK_FIELDS as $field) {
            if ($type === 'ppp' && in_array($field, self::ADDRESS_FIELDS, true)) {
                /* a modem's form has no addresses: legacy stores its local and remote IP empty, and no subnets */
                if (in_array($field, ['localip', 'gateway'], true)) {
                    $this->set($node, $field, '');
                } else {
                    unset($node->$field);
                }
                continue;
            }
            $values = $this->listOf($input, $field, false);
            $this->set($node, $field, implode(',', array_map(fn(int $i) => $values[$i] ?? '', array_keys($ports))));
        }
    }

    /** `password_clear`: a modem's password, which no field requires, goes. The others need one. */
    private function clearsPassword(string $type, array $input): bool
    {
        return $type === 'ppp' && $this->flag($input, 'password_clear');
    }

    /**
     * The links. A configuration can hold an empty `<ppp/>`, as a default one
     * does: it is no link, and is left alone.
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

    private function find(string $id): ?SimpleXMLElement
    {
        if ($id === '') {
            return null;
        }
        foreach ($this->nodes() as $node) {
            if ((string)$node->if === $id) {
                return $node;
            }
        }
        return null;
    }

    /** The lowest ptpid that no link has, as interfaces_ptpid_next(). */
    private function nextPtpid(): int
    {
        $used = [];
        foreach ($this->nodes() as $node) {
            $used[] = (string)$node->ptpid;
        }
        $ptpid = 0;
        while (in_array((string)$ptpid, $used, true)) {
            $ptpid++;
        }
        return $ptpid;
    }

    private function root(): SimpleXMLElement
    {
        $config = $this->config();
        if (!isset($config->ppps)) {
            $config->addChild('ppps');
        }
        return $config->ppps;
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
     * (which a port can be, see ports()).
     *
     * @return array<string, string>
     */
    private function portNames(): array
    {
        $names = $this->configuredInterfaces();
        foreach ($this->interfaces() as $key => $interface) {
            $device = (string)$interface->if;
            if (isset($names[(string)$key]) && $device !== '') {
                $names[$device] ??= $names[(string)$key];
            }
        }
        return $names;
    }

    /** @return array<string, string> the enabled interfaces that are not virtual, by key, as get_configured_interface_with_descr() */
    private function configuredInterfaces(): array
    {
        $interfaces = [];
        foreach ($this->interfaces() as $key => $interface) {
            if (!isset($interface->virtual) && isset($interface->enable)) {
                $descr = (string)$interface->descr;
                $interfaces[(string)$key] = $descr !== '' ? $descr : strtoupper((string)$key);
            }
        }
        return $interfaces;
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

    private function set(SimpleXMLElement $node, string $key, string $value): void
    {
        if (!isset($node->$key)) {
            $node->addChild($key);
        }
        $node->$key = $value;
    }

    private function setOrDrop(SimpleXMLElement $node, string $key, string $value): void
    {
        if ($value === '') {
            unset($node->$key);
        } else {
            $this->set($node, $key, $value);
        }
    }

    /** @return list<string> */
    private function split(string $value): array
    {
        return array_values(array_filter(explode(',', $value), fn($item) => $item !== ''));
    }

    /**
     * @param bool $compact drop the empty values (a choice of ports), or keep them in place (the values of each link)
     * @return list<string>
     */
    private function listOf(array $input, string $name, bool $compact = true): array
    {
        $value = $input[$name] ?? [];
        if (is_string($value)) {
            $value = explode(',', $value);
        }
        if (!is_array($value)) {
            return [];
        }
        /* a comma would shift the values of the links after it */
        $items = array_map(fn($item) => is_scalar($item) ? str_replace(',', '', trim((string)$item)) : '', array_values($value));
        return $compact ? array_values(array_filter($items, fn($item) => $item !== '')) : $items;
    }

    private function text(array $input, string $name): string
    {
        $value = $input[$name] ?? '';
        if (is_bool($value)) {
            return $value ? '1' : '';
        }
        return is_scalar($value) ? trim((string)$value) : '';
    }

    /** A password or an init string: kept as typed. */
    private function secret(array $input, string $name): string
    {
        $value = $input[$name] ?? '';
        return is_string($value) ? $value : '';
    }

    private function flag(array $input, string $name): bool
    {
        return !empty($input[$name]) && $input[$name] !== 'false' && $input[$name] !== '0';
    }
}
