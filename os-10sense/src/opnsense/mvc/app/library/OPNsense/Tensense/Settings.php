<?php

namespace OPNsense\Tensense;

use OPNsense\Core\Config;
use OPNsense\Firewall\Util;

/**
 * Reads and writes the fields of SettingsMap. Values on the wire follow the core
 * API: strings, "0"/"1" for flags, option lists when read and comma separated
 * keys when written.
 */
class Settings
{
    private const MAX_DNS_SERVERS = 8;

    private Options $options;
    /** @var callable(string): bool whether the user holds a core privilege */
    private $may;

    /** Apply groups of the fields the last write() changed. */
    public array $changedGroups = [];
    /** DNS servers whose gateway route the last write() made stale. */
    public array $staleRoutes = [];

    public function __construct(callable $may)
    {
        $this->may = $may;
        $this->options = new Options();
    }

    /**
     * @return array page => tab => field => value, without what the user may not access
     */
    public function read(): array
    {
        $result = [];
        foreach (SettingsMap::fields() as $page => $tabs) {
            foreach ($tabs as $tab => $fields) {
                foreach ($fields as $name => $field) {
                    if (($this->may)($field['priv'])) {
                        $result[$page][$tab][$name] = $this->present($field, $this->value($field));
                    }
                }
            }
        }
        return $result;
    }

    /**
     * Applies a partial tree of new values to the in-memory configuration. Only
     * values that differ from the current ones are checked and written. Nothing is
     * written when any of them is rejected.
     *
     * The caller holds the config lock, and saves when $changed comes back true.
     *
     * @return array validation messages by "settings.<page>.<tab>.<field>"
     */
    public function write(array $input, bool &$changed): array
    {
        $map = SettingsMap::fields();
        $messages = [];
        $changes = [];

        foreach ($input as $page => $tabs) {
            foreach ((array)$tabs as $tab => $values) {
                foreach ((array)$values as $name => $value) {
                    $path = "settings.{$page}.{$tab}.{$name}";
                    $field = $map[$page][$tab][$name] ?? null;
                    if ($field === null) {
                        $messages[$path] = gettext('Unknown setting.');
                        continue;
                    }
                    /*
                     * Before the value is read, so the answer never depends on it:
                     * otherwise an unprivileged user learns a field's current value by
                     * telling the "unchanged" pass (saved) from this message (failed).
                     */
                    if (!($this->may)($field['priv'])) {
                        $messages[$path] = gettext('You do not have permission to change this setting.');
                        continue;
                    }
                    if (!is_scalar($value) && $value !== null) {
                        $messages[$path] = gettext('A single value is expected.');
                        continue;
                    }
                    $value = $this->normalize($field, (string)$value);
                    $current = $this->value($field);
                    if ($value === $this->normalize($field, $current)) {
                        continue;
                    }
                    $error = $this->validate($field, $value, $current);
                    if ($error !== null) {
                        $messages[$path] = $error;
                        continue;
                    }
                    $changes[] = [$field, $value];
                }
            }
        }

        $changed = empty($messages) && !empty($changes);
        if ($changed) {
            foreach ($changes as [$field, $value]) {
                $this->store($field, $value);
                $this->changedGroups = array_values(array_unique(array_merge($this->changedGroups, $field['apply'])));
            }
        }
        return $messages;
    }

    /** The current value of a field in wire form. */
    private function value(array $field): string
    {
        $root = Config::getInstance()->object();
        if ($field['type'] == 'dnsservers') {
            $servers = [];
            foreach ($root->system->dnsserver as $server) {
                $servers[] = (string)$server;
            }
            return implode(',', array_filter($servers));
        }
        $node = $this->node($field['path']);
        switch ($field['type']) {
            case 'flag':
                $on = $node !== null && (!$field['truthy'] || !empty((string)$node));
                return $on !== $field['invert'] ? '1' : '0';
            case 'select':
                return $node === null || (string)$node === '' ? $field['default'] : (string)$node;
            case 'multi':
                return str_replace($field['separator'], ',', (string)$node);
            case 'bits':
                $sum = (int)(string)$node;
                $keys = array_filter(array_keys($this->options->get($field['options'])), fn($bit) => ($sum & (int)$bit) !== 0);
                return implode(',', $keys);
            case 'textarea':
                $text = (string)$node;
                return $field['base64'] ? (string)base64_decode($text) : $text;
            default:
                return (string)$node;
        }
    }

    private function normalize(array $field, string $value): string
    {
        $value = trim($value);
        if ($field['type'] == 'textarea') {
            return str_replace("\r\n", "\n", $value);
        }
        if (in_array($field['type'], ['multi', 'bits', 'dnsservers'])) {
            return implode(',', array_filter(array_map('trim', explode(',', $value)), 'strlen'));
        }
        return $value;
    }

    private function present(array $field, string $value)
    {
        if (!in_array($field['type'], ['select', 'multi', 'bits'])) {
            return $value;
        }
        $selected = $field['type'] == 'select' ? [$value] : explode(',', $value);
        $options = $this->options->get($field['options']);
        /* keep a stored value visible when the system no longer offers it */
        foreach ($selected as $key) {
            if ($key !== '' && !isset($options[$key])) {
                $options[$key] = $key;
            }
        }
        $result = [];
        foreach ($options as $key => $label) {
            $result[$key] = ['value' => $label, 'selected' => in_array((string)$key, $selected, true) ? 1 : 0];
        }
        return $result;
    }

    private function validate(array $field, string $value, string $current): ?string
    {
        switch ($field['type']) {
            case 'flag':
                return in_array($value, ['0', '1']) ? null : gettext('Expected 0 or 1.');
            case 'select':
                return array_key_exists($value, $this->options->get($field['options'])) ?
                    null : gettext('This option is not available.');
            case 'multi':
            case 'bits':
                $options = $this->options->get($field['options']);
                $keys = $value === '' ? [] : explode(',', $value);
                foreach ($keys as $key) {
                    if (!array_key_exists($key, $options)) {
                        return sprintf(gettext('The option "%s" is not available.'), $key);
                    }
                }
                return ($field['options'] ?? '') == 'ssl_ciphers' ? $this->validateCiphers($keys) : null;
            case 'textarea':
                return null;
            case 'dnsservers':
                $servers = $value === '' ? [] : explode(',', $value);
                foreach ($servers as $server) {
                    if (!Util::isIpAddress($server)) {
                        return sprintf(gettext('"%s" is not a valid IP address.'), $server);
                    }
                }
                if (count($servers) > self::MAX_DNS_SERVERS || count($servers) != count(array_unique($servers))) {
                    return sprintf(gettext('Enter at most %s different servers.'), self::MAX_DNS_SERVERS);
                }
                return null;
            default:
                if ($value === '') {
                    return $field['required'] ? gettext('A value is required.') : null;
                }
                return $this->validateText($field, $value);
        }
    }

    private function validateText(array $field, string $value): ?string
    {
        $check = $field['check'];
        /* the patterns of legacy is_hostname() and is_domain() */
        $hostname = '/^(?:(?:[a-z0-9_]|[a-z0-9_][a-z0-9_\-]*[a-z0-9_])\.)*(?:[a-z0-9_]|[a-z0-9_][a-z0-9_\-]*[a-z0-9_])$/iD';
        $domain = '/^(?:(?:[a-z0-9]|[a-z0-9][a-z0-9\-]*[a-z0-9])\.)*(?:[a-z0-9]|[a-z0-9][a-z0-9\-]*[a-z0-9])$/iD';
        $integer = fn(int $min, int $max) => ctype_digit($value) && (int)$value >= $min && (int)$value <= $max;

        switch ($check) {
            case 'hostname':
                return preg_match($hostname, $value) ? null :
                    gettext("The hostname may only contain the characters a-z, 0-9 and '-'.");
            case 'domain':
                return preg_match($domain, $value) ? null :
                    gettext("The domain may only contain the characters a-z, 0-9, '-' and '.'.");
            case 'search_domains':
                foreach (explode(',', $value) as $item) {
                    if ($item !== '.' && !preg_match($domain, $item)) {
                        return gettext("A search domain may only contain the characters a-z, 0-9, '-' and '.'.");
                    }
                }
                return null;
            case 'hostnames':
                foreach (explode(' ', $value) as $item) {
                    if (!preg_match($hostname, $item)) {
                        return sprintf(gettext('Alternate hostname %s is not a valid hostname.'), $item);
                    }
                }
                return null;
            case 'port':
                return $integer(1, 65535) ? null : gettext('You must specify a valid port number.');
            case 'positive':
                return $integer(1, PHP_INT_MAX) ? null : gettext('Enter a whole number greater than 0.');
            case 'percent':
                return $integer(0, 100) ? null : gettext('Enter a percentage from 0 to 100.');
            case 'integer':
                return $integer($field['min'], $field['max']) ? null :
                    sprintf(gettext('Enter a whole number from %s to %s.'), $field['min'], $field['max']);
            case 'seconds':
                /* the offset ntpd's fudge time1/time2 take */
                return is_numeric($value) && !preg_match('/[e\s]/i', $value) ? null :
                    gettext('Enter a number of seconds, such as 0.155.');
            case 'refid':
                /* ntpd's refid is at most four ASCII characters */
                return preg_match('/^[\x21-\x7e]{1,4}$/', $value) ? null :
                    gettext('Enter 1 to 4 characters, without spaces.');
        }
        throw new \LogicException("Unknown check {$check}");
    }

    private function validateCiphers(array $selected): ?string
    {
        if (empty($selected) || in_array('TLS_AES_128_GCM_SHA256', $selected)) {
            return null;
        }
        /* RFC 8446 makes this cipher mandatory once any TLS 1.3 cipher is picked */
        $all = json_decode((new \OPNsense\Core\Backend())->configdRun('system ssl ciphers'), true) ?? [];
        foreach ($selected as $cipher) {
            if (($all[$cipher]['version'] ?? '') == 'TLSv1.3') {
                return gettext('A TLS 1.3-compliant application MUST implement the TLS_AES_128_GCM_SHA256 according to RFC 8446.');
            }
        }
        return null;
    }

    private function store(array $field, string $value): void
    {
        switch ($field['type']) {
            case 'dnsservers':
                $this->storeDnsServers($value === '' ? [] : explode(',', $value));
                return;
            case 'flag':
                /* not `xor`: it binds weaker than the assignment */
                $on = ($value === '1') !== $field['invert'];
                $this->put($field['path'], $on ? $field['on'] : $field['off']);
                break;
            case 'select':
                $this->put($field['path'], $value === '' || $value === $field['remove'] ? null : $value);
                break;
            case 'multi':
                $this->put($field['path'], $value === '' ? null : str_replace(',', $field['separator'], $value));
                break;
            case 'bits':
                $sum = array_sum(array_map('intval', $value === '' ? [] : explode(',', $value)));
                $this->put($field['path'], $sum === 0 ? null : (string)$sum);
                break;
            case 'textarea':
                $this->put($field['path'], $value === '' ? null : ($field['base64'] ? base64_encode($value) : $value));
                break;
            default:
                $this->put($field['path'], $value === '' ? null : $value);
        }
        if (str_starts_with($field['path'], 'system/ssh/')) {
            /* keeps the installer from starting sshd on its own, as upstream does */
            $this->put('system/ssh/noauto', '1');
        }
    }

    /**
     * Each server may have a gateway, stored by position in system/dns<N>gw. The GUI
     * only edits the addresses, so a gateway follows its address. (The legacy page
     * compacts the addresses but not the gateways, which can mix them up.)
     */
    private function storeDnsServers(array $servers): void
    {
        $system = Config::getInstance()->object()->system;
        $gateways = [];
        $position = 0;
        foreach ($system->dnsserver as $server) {
            $position++;
            $gateway = (string)$system->{"dns{$position}gw"};
            if ($gateway !== '' && $gateway !== 'none') {
                $gateways[(string)$server] = $gateway;
            }
        }
        unset($system->dnsserver);
        foreach ($servers as $server) {
            $system->addChild('dnsserver', $server);
        }
        for ($i = 1; $i <= self::MAX_DNS_SERVERS; $i++) {
            $system->{"dns{$i}gw"} = $gateways[$servers[$i - 1] ?? ''] ?? 'none';
        }
        $this->staleRoutes = array_values(array_diff(array_keys($gateways), $servers));
    }

    private function node(string $path): ?\SimpleXMLElement
    {
        $node = Config::getInstance()->object();
        foreach (explode('/', $path) as $name) {
            if (!isset($node->$name)) {
                return null;
            }
            $node = $node->$name;
        }
        return $node;
    }

    /** Sets the element at $path, creating its parents. null removes it. */
    private function put(string $path, ?string $value): void
    {
        $names = explode('/', $path);
        $leaf = array_pop($names);
        $node = Config::getInstance()->object();
        foreach ($names as $name) {
            if (!isset($node->$name)) {
                if ($value === null) {
                    return;
                }
                $node->addChild($name);
            }
            $node = $node->$name;
        }
        if ($value === null) {
            unset($node->$leaf);
        } else {
            $node->$leaf = $value;
        }
    }
}
