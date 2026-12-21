<?php

namespace OPNsense\Tensense;

use OPNsense\Firewall\Util;
use SimpleXMLElement;

/**
 * A PPPoE, PPTP or L2TP link: on one network port or more (a multilink
 * connection, MLPPP), each with its own values (`localip`, `subnet`,
 * `gateway`, `remotenet`, `bandwidth`, `mtu`, `mru`, `mrru`), as lists in the
 * order of `ports`, as config.xml joins them with commas. It needs its
 * credentials. A link that an interface is assigned to keeps its type: the
 * type names its device, which the assignment refers to.
 */
class PppLink extends PppForm
{
    public const KEY = 'ppp';
    public const TYPES = ['pppoe', 'pptp', 'l2tp'];

    /** The values of each port, in the order of `ports`. */
    private const PORT_FIELDS = ['localip', 'subnet', 'gateway', 'remotenet', 'bandwidth', 'mtu', 'mru', 'mrru'];
    /** The fields of a modem, which a link drops. */
    private const MODEM_FIELDS = ['phone', 'apn', 'apnum', 'simpin', 'pin-wait', 'connect-timeout', 'initstr'];

    public function ports(): array
    {
        return $this->ppps->networkPorts();
    }

    protected function typeOf(array $input): string
    {
        return $this->text($input, 'type');
    }

    protected function readOwn(SimpleXMLElement $node): array
    {
        $ports = Ppps::split((string)$node->ports);
        $form = [
            'type' => (string)$node->type,
            'ports' => $ports,
            'provider' => (string)$node->provider,
            'hostuniq' => (string)$node->hostuniq,
        ];
        foreach (self::PORT_FIELDS as $field) {
            /* one value per port: an older entry may have fewer */
            $values = explode(',', (string)$node->$field);
            $form[$field] = array_map(fn(int $i) => $values[$i] ?? '', array_keys($ports));
        }
        return $form;
    }

    protected function validate(?SimpleXMLElement $node, array $input, callable $error): void
    {
        $required = gettext('This field is required.');
        $type = $this->typeOf($input);
        if (!in_array($type, self::TYPES, true)) {
            $error('type', gettext('Please choose a Link Type.'));
            return;
        }
        if ($node !== null && $type !== (string)$node->type && $this->ppps->assignedTo((string)$node->if) !== null) {
            $error('type', gettext('The type of a link that an interface is assigned to cannot change.'));
        }

        $ports = $this->listOf($input, 'ports');
        if (empty($ports)) {
            $error('ports', $required);
        }
        $this->checkPorts($node, $ports, 'ports', $error);

        if ($this->text($input, 'username') === '') {
            $error('username', $required);
        }
        $this->checkPassword($node, $input, $error);
        $tunnel = $type !== 'pppoe';
        if ($tunnel && $this->flag($input, 'ondemand') && $this->text($input, 'idletimeout') === '') {
            $error('idletimeout', $required);
        }

        /* the pattern of legacy is_domain() */
        $domain = '/^(?:(?:[a-z0-9]|[a-z0-9][a-z0-9\-]*[a-z0-9])\.)*(?:[a-z0-9]|[a-z0-9][a-z0-9\-]*[a-z0-9])$/i';
        $provider = $this->text($input, 'provider');
        if ($type === 'pppoe' && $provider !== '' && !preg_match($domain, $provider)) {
            $error('provider', gettext('The Service name contains invalid characters.'));
        }
        $this->checkLines($input, ['provider', 'hostuniq'], $error);

        /* a port's messages go to its own values, `<field>.<i>` in the order of the ports */
        foreach (array_keys($ports) as $i) {
            $value = fn(string $field) => $this->listOf($input, $field, false)[$i] ?? '';
            $portError = fn(string $field, string $message) => $error("{$field}.{$i}", $message);
            foreach (['localip' => gettext('A valid local IP address must be specified.'),
                      'gateway' => gettext('A valid gateway IP address must be specified.')] as $field => $message) {
                $address = $value($field);
                if ($address === '' ? $tunnel : !Util::isIpAddress($address)) {
                    $portError($field, $message);
                }
            }
            foreach (['subnet', 'remotenet'] as $field) {
                $bits = $value($field);
                if ($bits !== '' && (!ctype_digit($bits) || (int)$bits > 32)) {
                    $portError($field, gettext('The subnet must be from 0 to 32.'));
                }
            }
            $this->checkParameters($value, $portError);
        }
    }

    protected function apply(SimpleXMLElement $node, array $input): void
    {
        $ports = $this->listOf($input, 'ports');
        $this->set($node, 'ports', implode(',', $ports));
        foreach (self::MODEM_FIELDS as $field) {
            unset($node->$field);
        }
        if ($this->typeOf($input) === 'pppoe') {
            $this->set($node, 'provider', $this->text($input, 'provider'));
            $this->setOrDrop($node, 'hostuniq', $this->text($input, 'hostuniq'));
        } else {
            unset($node->provider, $node->hostuniq);
        }
        foreach (self::PORT_FIELDS as $field) {
            $values = $this->listOf($input, $field, false);
            $this->set($node, $field, implode(',', array_map(fn(int $i) => $values[$i] ?? '', array_keys($ports))));
        }
    }
}
