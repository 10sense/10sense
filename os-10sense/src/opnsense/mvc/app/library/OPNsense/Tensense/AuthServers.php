<?php

namespace OPNsense\Tensense;

use OPNsense\Auth\AuthenticationFactory;
use OPNsense\Core\Config;
use SimpleXMLElement;

/**
 * The authentication servers of the legacy system_authservers.php: what its list
 * shows, and what its form reads and saves.
 *
 * A server is addressed by its refid (the legacy page uses the position in the
 * list). The form is flat. Its field names are the legacy form's, except that
 * the group synchronisation has the same names for every type: the legacy page
 * stores LDAP's under `ldap_sync_*` and RADIUS's under `sync_*`.
 *
 * Secrets (the LDAP bind password, the RADIUS shared secret) are never read.
 * `<name>_set` says whether there is one, and an empty value on write keeps it.
 *
 * The local database is not a server of the configuration. It has a fixed id, and
 * its form is the password policy of the local accounts, which core keeps in
 * `system/webgui`.
 */
class AuthServers
{
    private const LDAP = ['ldap', 'ldap-totp'];
    /* the built in server of core */
    private const LOCAL = 'Local Database';
    /* no refid is the same: those are hexadecimal */
    private const LOCAL_ID = 'local';

    /* the password policy: the check boxes, and the choices of the legacy form */
    private const POLICY_FLAGS = [
        'enable_password_policy_constraints', 'password_policy_complexity', 'password_policy_compliance',
    ];
    private const POLICY_CHOICES = [
        'password_policy_duration' => ['0', '30', '90', '180', '360'],
        'password_policy_length' => ['4', '6', '8', '10', '12', '14', '16'],
    ];
    /* what the legacy form selects when nothing is stored */
    private const POLICY_DEFAULTS = ['password_policy_duration' => '0', 'password_policy_length' => '8'];

    private AuthenticationFactory $factory;
    /** @var array<string, array>|null */
    private ?array $types = null;

    public function __construct()
    {
        $this->factory = new AuthenticationFactory();
    }

    /**
     * The types that can be added, each with the fields core's connector asks for
     * on top of the common ones.
     *
     * @return list<array{type: string, description: string, fields: list<array>}>
     */
    public function types(): array
    {
        $result = [];
        foreach ($this->connectors() as $type => $connector) {
            $fields = [];
            foreach ($connector['additionalFields'] as $name => $field) {
                $options = [];
                foreach (($field['options'] ?? []) as $value => $label) {
                    $options[] = ['value' => (string)$value, 'label' => (string)$label];
                }
                $fields[] = [
                    'name' => (string)$name,
                    'label' => (string)($field['name'] ?? $name),
                    'help' => (string)($field['help'] ?? ''),
                    'kind' => ($field['type'] ?? 'text') === 'dropdown' ? 'select'
                        : (($field['type'] ?? 'text') === 'checkbox' ? 'checkbox' : 'text'),
                    'default' => (string)($field['default'] ?? ''),
                    'options' => $options,
                ];
            }
            $result[] = ['type' => $type, 'description' => (string)$connector['description'], 'fields' => $fields];
        }
        return $result;
    }

    /** @return list<string> the names of the local groups, which the synchronisation can add users to */
    public function groups(): array
    {
        $names = [];
        foreach (Config::getInstance()->object()->system->group as $group) {
            $names[] = (string)$group->name;
        }
        sort($names);
        return $names;
    }

    /** @return list<array{id: string, name: string, type: string, description: string, host: string, editable: bool}> */
    public function rows(): array
    {
        $system = Config::getInstance()->object()->system;
        $rows = [];
        foreach ($system->authserver as $node) {
            if ((string)$node->name === '' || (string)$node->type === '') {
                continue;
            }
            $type = (string)$node->type;
            $rows[] = [
                'id' => $this->id($node),
                'name' => (string)$node->name,
                'type' => $type,
                'description' => $this->connectors()[$type]['description'] ?? (string)$node->name,
                'host' => (string)$node->host,
                'editable' => true,
            ];
        }
        /* like the legacy list: the local database is last, and has no host of its own */
        $rows[] = [
            'id' => self::LOCAL_ID,
            'name' => self::LOCAL,
            'type' => 'local',
            'description' => self::LOCAL,
            'host' => (string)$system->hostname,
            'editable' => true,
        ];
        return $rows;
    }

    /** @return array<string, mixed>|null the form of a server, null when there is none by that id */
    public function read(string $id): ?array
    {
        if ($id === self::LOCAL_ID) {
            return ['type' => 'local', 'name' => self::LOCAL] + $this->readPolicy();
        }
        $node = $this->find($id);
        if ($node === null) {
            return null;
        }
        $type = (string)$node->type;
        $server = ['type' => $type, 'name' => (string)$node->name];
        foreach ($this->fields($type) as $name => [$key, $kind]) {
            $value = (string)$node->$key;
            switch ($kind) {
                case 'bool':
                    $server[$name] = empty($value) ? '0' : '1';
                    break;
                case 'list':
                    $server[$name] = array_values(array_filter(explode(',', $value), fn($i) => $i !== ''));
                    break;
                case 'secret':
                    $server["{$name}_set"] = $value === '' ? '0' : '1';
                    break;
                default:
                    $server[$name] = $value;
            }
        }
        if ($type === 'radius') {
            $server['radius_srvcs'] = (string)$node->radius_acct_port !== '' ? 'both' : 'auth';
            if ($server['radius_auth_port'] === '') {
                $server['radius_auth_port'] = '1812';
            }
        }
        return $server;
    }

    /**
     * Adds a server ($id is null) or changes one, or the password policy of the local
     * database. The type and the name of an existing server stay.
     *
     * @param array<string, mixed> $input the form
     * @return array<string, string> the messages by `server.<field>`, empty when it was saved. The caller saves the configuration.
     */
    public function write(?string $id, array $input): array
    {
        if ($id === self::LOCAL_ID) {
            return $this->writePolicy($input);
        }
        $node = $id === null ? null : $this->find($id);
        if ($id !== null && $node === null) {
            return ['server' => gettext('This authentication server does not exist.')];
        }
        $type = $node === null ? $this->text($input, 'type') : (string)$node->type;
        $name = $node === null ? $this->text($input, 'name') : (string)$node->name;
        $input = $this->withDefaults($type, $input);

        $errors = $this->validate($node, $type, $name, $input);
        if (!empty($errors)) {
            return $errors;
        }

        if ($node === null) {
            $node = Config::getInstance()->object()->system->addChild('authserver');
            $node->addChild('refid', uniqid());
            $node->addChild('type', $type);
            $node->addChild('name');
            $node->name = $name;
        }
        $this->apply($node, $type, $input);
        return [];
    }

    /** @return array<string, string> */
    private function readPolicy(): array
    {
        $webgui = Config::getInstance()->object()->system->webgui;
        $policy = [];
        foreach (self::POLICY_FLAGS as $key) {
            $policy[$key] = empty((string)$webgui->$key) ? '0' : '1';
        }
        foreach (self::POLICY_DEFAULTS as $key => $default) {
            $policy[$key] = (string)$webgui->$key ?: $default;
        }
        return $policy;
    }

    /**
     * Like the legacy page, all of the policy is stored, also while it is off, and what is
     * empty or "0" is removed.
     *
     * @return array<string, string> the messages by `server.<field>`
     */
    private function writePolicy(array $input): array
    {
        $current = $this->readPolicy();
        $policy = [];
        foreach (self::POLICY_FLAGS as $key) {
            $policy[$key] = $this->flag($input, $key) ? '1' : '';
        }
        $errors = [];
        foreach (self::POLICY_CHOICES as $key => $choices) {
            $policy[$key] = $this->text($input, $key);
            /* the form does not show it while the policy is off: one that was cleared before is kept */
            if ($policy[$key] === '' && $policy['enable_password_policy_constraints'] === '') {
                $policy[$key] = $current[$key];
            }
            /* one that was set by other means than the form may stay */
            if (!in_array($policy[$key], [...$choices, $current[$key]], true)) {
                $errors["server.{$key}"] = gettext('This is not one of the choices.');
            }
        }
        if (!empty($errors)) {
            return $errors;
        }

        $system = Config::getInstance()->object()->system;
        $webgui = isset($system->webgui) ? $system->webgui : $system->addChild('webgui');
        foreach ($policy as $key => $value) {
            if (empty($value)) {
                unset($webgui->$key);
            } else {
                $this->set($webgui, $key, $value);
            }
        }
        return [];
    }

    /**
     * The form with the connector's default for each choice that was left out, as the legacy page
     * posts the one it preselects (e.g. the RADIUS protocol, PAP).
     *
     * @param array<string, mixed> $input
     * @return array<string, mixed>
     */
    private function withDefaults(string $type, array $input): array
    {
        foreach (($this->connectors()[$type]['additionalFields'] ?? []) as $field => $spec) {
            if (($spec['type'] ?? '') === 'dropdown' && ($spec['default'] ?? '') !== '' && $this->text($input, $field) === '') {
                $input[$field] = (string)$spec['default'];
            }
        }
        return $input;
    }

    /** @return bool whether there was a server by that id. The caller saves the configuration. */
    public function delete(string $id): bool
    {
        $node = $this->find($id);
        if ($node === null) {
            return false;
        }
        /* the legacy page removes every server of that name */
        $name = (string)$node->name;
        $doomed = [];
        foreach (Config::getInstance()->object()->system->authserver as $candidate) {
            if ((string)$candidate->name === $name) {
                $doomed[] = dom_import_simplexml($candidate);
            }
        }
        foreach ($doomed as $element) {
            $element->parentNode->removeChild($element);
        }
        return true;
    }

    /** @return array<string, string> */
    private function validate(?SimpleXMLElement $node, string $type, string $name, array $input): array
    {
        $errors = [];
        $error = function (string $field, string $message) use (&$errors) {
            $errors["server.{$field}"] ??= $message;
        };
        $required = gettext('This field is required.');
        $connectors = $this->connectors();

        if ($node === null) {
            if (!isset($connectors[$type])) {
                $error('type', gettext('This is not a type of authentication server.'));
            }
            if ($name === '') {
                $error('name', gettext('A server name must be provided.'));
            } elseif (!preg_match('/^[a-z0-9_\+\-.\s]+$/i', $name)) {
                $error('name', gettext('Invalid server name given.'));
            } elseif (isset($this->factory->listServers()[$name])) {
                $error('name', gettext('An authentication server with the same name already exists.'));
            }
        }
        if (!isset($connectors[$type])) {
            return $errors;
        }

        if (in_array($type, self::LDAP)) {
            foreach (
                ['host', 'ldap_port', 'ldap_urltype', 'ldap_protver', 'ldap_scope', 'ldap_attr_user', 'ldap_authcn']
                as $field
            ) {
                if ($this->text($input, $field) === '') {
                    $error($field, $required);
                }
            }
            $keepsPassword = $node !== null && (string)$node->ldap_bindpw !== '';
            if (
                $this->text($input, 'ldap_binddn') !== '' && $this->text($input, 'ldap_bindpw') === ''
                && !$keepsPassword
            ) {
                $error('ldap_bindpw', $required);
            }
        } elseif ($type === 'radius') {
            if ($this->text($input, 'host') === '') {
                $error('host', $required);
            }
            $services = $this->text($input, 'radius_srvcs');
            if (!in_array($services, ['both', 'auth'])) {
                $error('radius_srvcs', $required);
            } elseif ($this->text($input, 'radius_auth_port') === '') {
                $error('radius_auth_port', $required);
            }
            if ($node === null && $this->text($input, 'radius_secret') === '') {
                $error('radius_secret', $required);
            }
            $timeout = $this->text($input, 'radius_timeout');
            if ($timeout !== '' && (!is_numeric($timeout) || $timeout <= 0)) {
                $error('radius_timeout', gettext('RADIUS Timeout value must be numeric and positive.'));
            }
        }

        $host = $this->text($input, 'host');
        /* the patterns of legacy is_hostname() */
        $hostname = '/^(?:(?:[a-z0-9_]|[a-z0-9_][a-z0-9_\-]*[a-z0-9_])\.)*(?:[a-z0-9_]|[a-z0-9_][a-z0-9_\-]*[a-z0-9_])$/iD';
        if ($host !== '' && !preg_match($hostname, $host) && filter_var($host, FILTER_VALIDATE_IP) === false) {
            $error('host', gettext('The host name contains invalid characters.'));
        }

        foreach ($connectors[$type]['additionalFields'] as $field => $spec) {
            if (!empty($spec['validate'])) {
                $value = ($spec['type'] ?? '') === 'checkbox'
                    ? ($this->flag($input, $field) ? '1' : null)
                    : ($input[$field] ?? null);
                foreach ($spec['validate']($value) as $message) {
                    $error($field, $message);
                }
            }
        }

        $groups = $this->fields($type)['sync_default_groups'] ?? null;
        if (
            $groups !== null && $this->flag($input, 'sync_create_local_users')
            && empty($input['sync_default_groups']) && !$this->flag($input, 'sync_memberof')
        ) {
            $error('sync_create_local_users', gettext('In order to automatically create users, a group policy needs to be configured (either choosing default groups and/or fetching the ones from the provider with the Synchronize groups option) otherwise you will end up with empty users.'));
        }
        return $errors;
    }

    private function apply(SimpleXMLElement $node, string $type, array $input): void
    {
        foreach ($this->fields($type) as $name => [$key, $kind]) {
            switch ($kind) {
                case 'bool':
                    $this->set($node, $key, $this->flag($input, $name) ? '1' : '');
                    break;
                case 'list':
                    $items = is_array($input[$name] ?? null) ? $input[$name] : [];
                    $items = array_filter(array_map('strval', array_filter($items, 'is_scalar')), fn($i) => $i !== '');
                    $this->set($node, $key, implode(',', $items));
                    break;
                case 'secret':
                    /* kept when left empty */
                    $secret = $input[$name] ?? '';
                    if (is_string($secret) && $secret !== '') {
                        $this->set($node, $key, $secret);
                    }
                    break;
                default:
                    $this->set($node, $key, $this->text($input, $name));
            }
        }

        if (in_array($type, self::LDAP)) {
            /* the bind credentials are a pair, and without a DN there are none */
            if ($this->text($input, 'ldap_binddn') === '') {
                unset($node->ldap_binddn, $node->ldap_bindpw);
            }
        } elseif ($type === 'radius') {
            if ($this->text($input, 'radius_timeout') === '') {
                $this->set($node, 'radius_timeout', '5');
            }
            if ($this->text($input, 'radius_stationid') === '') {
                unset($node->radius_stationid);
            }
            if ($this->text($input, 'radius_srvcs') !== 'both') {
                unset($node->radius_acct_port);
            }
        }

        foreach ($this->connectors()[$type]['additionalFields'] as $field => $spec) {
            if (($spec['type'] ?? '') === 'checkbox') {
                $this->set($node, $field, $this->flag($input, $field) ? '1' : '');
            } else {
                $this->set($node, $field, $this->text($input, $field));
            }
        }
    }

    /**
     * The common fields of a type: form name => [key in config.xml, kind].
     *
     * @return array<string, array{0: string, 1: string}>
     */
    private function fields(string $type): array
    {
        if (in_array($type, self::LDAP)) {
            return [
                'host' => ['host', 'text'],
                'ldap_port' => ['ldap_port', 'text'],
                'ldap_urltype' => ['ldap_urltype', 'text'],
                'ldap_protver' => ['ldap_protver', 'text'],
                'ldap_scope' => ['ldap_scope', 'text'],
                'ldap_basedn' => ['ldap_basedn', 'text'],
                'ldap_authcn' => ['ldap_authcn', 'text'],
                'ldap_extended_query' => ['ldap_extended_query', 'text'],
                'ldap_attr_user' => ['ldap_attr_user', 'text'],
                'ldap_binddn' => ['ldap_binddn', 'text'],
                'ldap_bindpw' => ['ldap_bindpw', 'secret'],
                'ldap_read_properties' => ['ldap_read_properties', 'bool'],
                'ldap_attr_memberof' => ['ldap_attr_memberof', 'text'],
                'sync_memberof' => ['ldap_sync_memberof', 'bool'],
                'sync_memberof_constraint' => ['ldap_sync_memberof_constraint', 'bool'],
                'sync_memberof_groups' => ['ldap_sync_memberof_groups', 'list'],
                'sync_default_groups' => ['ldap_sync_default_groups', 'list'],
                'sync_create_local_users' => ['ldap_sync_create_local_users', 'bool'],
            ];
        }
        if ($type === 'radius') {
            return [
                'host' => ['host', 'text'],
                'radius_secret' => ['radius_secret', 'secret'],
                'radius_auth_port' => ['radius_auth_port', 'text'],
                'radius_acct_port' => ['radius_acct_port', 'text'],
                'radius_timeout' => ['radius_timeout', 'text'],
                'radius_stationid' => ['radius_stationid', 'text'],
                'sync_memberof' => ['sync_memberof', 'bool'],
                'sync_memberof_groups' => ['sync_memberof_groups', 'list'],
                'sync_default_groups' => ['sync_default_groups', 'list'],
                'sync_create_local_users' => ['sync_create_local_users', 'bool'],
            ];
        }
        return [];
    }

    /** @return array<string, array> the types core knows, by type */
    private function connectors(): array
    {
        return $this->types ??= $this->factory->listConfigOptions();
    }

    private function find(string $id): ?SimpleXMLElement
    {
        if ($id === '') {
            return null;
        }
        foreach (Config::getInstance()->object()->system->authserver as $node) {
            if ((string)$node->name !== '' && $this->id($node) === $id) {
                return $node;
            }
        }
        return null;
    }

    /** Servers of old configurations have no refid. */
    private function id(SimpleXMLElement $node): string
    {
        $refid = (string)$node->refid;
        return $refid !== '' ? $refid : md5((string)$node->name);
    }

    private function set(SimpleXMLElement $node, string $key, string $value): void
    {
        if (!isset($node->$key)) {
            $node->addChild($key);
        }
        $node->$key = $value;
    }

    private function text(array $input, string $name): string
    {
        $value = $input[$name] ?? '';
        if (is_bool($value)) {
            return $value ? '1' : '';
        }
        return is_scalar($value) ? trim((string)$value) : '';
    }

    private function flag(array $input, string $name): bool
    {
        return !empty($input[$name]) && $input[$name] !== 'false';
    }
}
