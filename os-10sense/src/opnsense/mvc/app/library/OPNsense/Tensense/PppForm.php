<?php

namespace OPNsense\Tensense;

use SimpleXMLElement;

/**
 * The form of a point-to-point link, as interfaces_ppps_edit.php reads and
 * saves it: what every type has (a description, the credentials, the options
 * of mpd), with the rest in its subclass, `PppLink` or `PppModem`. A form only
 * sees the links of its own types.
 *
 * The form is flat, a check box "0"/"1". The password is never read:
 * `password_set` says whether there is one, and an empty one on write keeps it.
 * As the legacy page, an option that is not set has no element.
 */
abstract class PppForm
{
    /** The key of the form in a request, and of its messages: `<KEY>.<field>`. */
    public const KEY = '';
    /** @var list<string> the types of the form's links */
    public const TYPES = [];

    private const FLAGS = ['ondemand', 'vjcomp', 'tcpmssfix', 'shortseq', 'acfcomp', 'protocomp'];

    protected Ppps $ppps;

    public function __construct(?Ppps $ppps = null)
    {
        $this->ppps = $ppps ?? new Ppps();
    }

    /** @return list<array{value: string, label: string}> what the link can be on */
    abstract public function ports(): array;

    /** @return array<string, string|list<string>>|null the form of a link, null when the form has none by that device */
    public function read(string $id): ?array
    {
        $node = $this->ppps->find($id, static::TYPES);
        if ($node === null) {
            return null;
        }
        $form = [
            'descr' => (string)$node->descr,
            'username' => (string)$node->username,
            'password_set' => (string)$node->password === '' ? '0' : '1',
            'idletimeout' => (string)$node->idletimeout,
        ];
        foreach (self::FLAGS as $flag) {
            $form[$flag] = isset($node->$flag) && (string)$node->$flag !== '' ? '1' : '0';
        }
        return $form + $this->readOwn($node);
    }

    /**
     * Adds a link ($id is null) or changes one.
     *
     * @param array<string, mixed> $input the form
     * @param string|null $device set to the link's device once it is written: a new type renames it
     * @return array<string, string> the messages by `<KEY>.<field>`, empty when it was written. The caller saves.
     */
    public function write(?string $id, array $input, ?string &$device = null): array
    {
        $node = $id === null ? null : $this->ppps->find($id, static::TYPES);
        if ($id !== null && $node === null) {
            return [static::KEY => gettext('This point-to-point link does not exist.')];
        }

        $errors = [];
        $error = function (string $field, string $message) use (&$errors): void {
            $errors[static::KEY . ".{$field}"] ??= $message;
        };
        $this->validate($node, $input, $error);
        $value = $this->text($input, 'idletimeout');
        if ($value !== '' && !ctype_digit($value)) {
            $error('idletimeout', gettext('This must be a whole number.'));
        }
        $this->checkLines($input, ['descr', 'username', 'idletimeout'], $error);
        if (strpbrk($this->secret($input, 'password'), "\n\r") !== false) {
            $error('password', gettext('This field contains invalid characters.'));
        }
        if (!empty($errors)) {
            return $errors;
        }

        $node ??= $this->ppps->create();
        $type = $this->typeOf($input);
        $this->set($node, 'type', $type);
        $this->set($node, 'if', $type . (string)$node->ptpid);
        /* an empty password keeps the stored one, unless it is dropped */
        $password = $this->secret($input, 'password');
        if ($password !== '') {
            $this->set($node, 'password', base64_encode($password));
        } elseif ($this->clearsPassword($input)) {
            unset($node->password);
        }
        $this->set($node, 'username', $this->text($input, 'username'));
        $this->setOrDrop($node, 'idletimeout', $this->text($input, 'idletimeout'));
        $this->setOrDrop($node, 'descr', $this->text($input, 'descr'));
        foreach (self::FLAGS as $flag) {
            if ($this->flag($input, $flag)) {
                $this->set($node, $flag, '1');
            } else {
                unset($node->$flag);
            }
        }
        $this->apply($node, $input);
        $device = (string)$node->if;
        return [];
    }

    /** The type the link is saved as. */
    abstract protected function typeOf(array $input): string;

    /** @return array<string, string|list<string>> the fields of the form's own */
    abstract protected function readOwn(SimpleXMLElement $node): array;

    /**
     * Checks the fields of the form's own, and the ports and credentials, which
     * each form requires differently.
     *
     * @param callable(string, string): void $error
     */
    abstract protected function validate(?SimpleXMLElement $node, array $input, callable $error): void;

    /** Stores the fields of the form's own, and drops those of the other types. */
    abstract protected function apply(SimpleXMLElement $node, array $input): void;

    /** An empty password drops the stored one, instead of keeping it. */
    protected function clearsPassword(array $input): bool
    {
        return false;
    }

    /**
     * Each port is one the link can be on. A port the link has stays valid
     * while its device is gone, e.g. a modem unplugged.
     *
     * @param list<string> $ports
     */
    protected function checkPorts(?SimpleXMLElement $node, array $ports, string $field, callable $error): void
    {
        $offered = array_column($this->ports(), 'value');
        if ($node !== null) {
            $offered = array_merge($offered, Ppps::split((string)$node->ports));
        }
        foreach ($ports as $port) {
            if (!in_array($port, $offered, true)) {
                $error($field, sprintf(gettext('%s cannot be a link of this type.'), $port));
            }
        }
    }

    /** A password is required, unless the link has one, which an empty field keeps. */
    protected function checkPassword(?SimpleXMLElement $node, array $input, callable $error): void
    {
        $keeps = $node !== null && (string)$node->password !== '';
        if ($this->secret($input, 'password') === '' && !$keeps) {
            $error('password', gettext('This field is required.'));
        }
    }

    /**
     * The parameters of one port of the link, as the legacy page checks them.
     *
     * @param callable(string): string $value a parameter of the port
     */
    protected function checkParameters(callable $value, string $port, callable $error): void
    {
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

    /** @param list<string> $fields */
    protected function checkWholeNumbers(array $input, array $fields, callable $error): void
    {
        foreach ($fields as $field) {
            $value = $this->text($input, $field);
            if ($value !== '' && !ctype_digit($value)) {
                $error($field, gettext('This must be a whole number.'));
            }
        }
    }

    /**
     * A line of mpd's configuration each: no line breaks.
     *
     * @param list<string> $fields
     */
    protected function checkLines(array $input, array $fields, callable $error): void
    {
        foreach ($fields as $field) {
            if (strpbrk($this->text($input, $field), "\n\r") !== false) {
                $error($field, gettext('This field contains invalid characters.'));
            }
        }
    }

    protected function set(SimpleXMLElement $node, string $key, string $value): void
    {
        if (!isset($node->$key)) {
            $node->addChild($key);
        }
        $node->$key = $value;
    }

    protected function setOrDrop(SimpleXMLElement $node, string $key, string $value): void
    {
        if ($value === '') {
            unset($node->$key);
        } else {
            $this->set($node, $key, $value);
        }
    }

    /**
     * @param bool $compact drop the empty values (a choice of ports), or keep them in place (the values of each port)
     * @return list<string>
     */
    protected function listOf(array $input, string $name, bool $compact = true): array
    {
        $value = $input[$name] ?? [];
        if (is_string($value)) {
            $value = explode(',', $value);
        }
        if (!is_array($value)) {
            return [];
        }
        /* a comma would shift the values of the ports after it */
        $items = array_map(fn($item) => is_scalar($item) ? str_replace(',', '', trim((string)$item)) : '', array_values($value));
        return $compact ? array_values(array_filter($items, fn($item) => $item !== '')) : $items;
    }

    protected function text(array $input, string $name): string
    {
        $value = $input[$name] ?? '';
        if (is_bool($value)) {
            return $value ? '1' : '';
        }
        return is_scalar($value) ? trim((string)$value) : '';
    }

    /** A password or an init string: kept as typed. */
    protected function secret(array $input, string $name): string
    {
        $value = $input[$name] ?? '';
        return is_string($value) ? $value : '';
    }

    protected function flag(array $input, string $name): bool
    {
        return !empty($input[$name]) && $input[$name] !== 'false' && $input[$name] !== '0';
    }
}
