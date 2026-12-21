<?php

namespace OPNsense\Tensense;

use OPNsense\Core\AppConfig;
use SimpleXMLElement;

/**
 * A modem (type PPP): on one serial device (`port`), which it dials. Its
 * parameters (`bandwidth`, `mtu`, `mru`, `mrru`) are that port's. Its
 * credentials are optional: `password_clear` drops a stored password, as the
 * legacy form stores the field as it is. Its form has no addresses, which
 * legacy stores empty.
 *
 * `pin_wait` and `connect_timeout` are config.xml's `pin-wait` and
 * `connect-timeout`.
 */
class PppModem extends PppForm
{
    public const KEY = 'modem';
    public const TYPES = ['ppp'];

    /** form name => key in config.xml */
    private const TEXT_FIELDS = [
        'phone' => 'phone',
        'apn' => 'apn',
        'apnum' => 'apnum',
        'simpin' => 'simpin',
        'pin_wait' => 'pin-wait',
        'connect_timeout' => 'connect-timeout',
    ];
    private const PARAMETERS = ['bandwidth', 'mtu', 'mru', 'mrru'];

    public function ports(): array
    {
        return $this->ppps->serialPorts();
    }

    /**
     * The plans that the form fills in from, of core's database of mobile
     * broadband providers (mobile-broadband-provider-info), as
     * getserviceproviders.php reads it: a provider's GSM access points for the
     * internet (one without a usage is) and its CDMA networks. A plan's name
     * falls back on its access point, or on CDMA on its provider's name. A
     * provider without a plan is left out, and so is a country without
     * providers. A country is its ISO 3166 code, in capitals.
     *
     * @return list<array{code: string, providers: list<array{name: string, plans: list<array{name: string, apn: string, username: string, password: string, cdma: bool}>}>}>|null
     *   null without the file
     */
    public static function serviceProviders(): ?array
    {
        $file = (new AppConfig())->application->contribDir . '/mobile-broadband-provider-info/serviceproviders.xml';
        /* the defaults load no DTD and expand no external entity */
        $xml = is_readable($file) ? @simplexml_load_file($file) : false;
        if ($xml === false) {
            return null;
        }
        /* the name without a language: the English one */
        $nameOf = function (SimpleXMLElement $parent): string {
            foreach ($parent->name as $name) {
                if (!isset($name->attributes('xml', true)['lang'])) {
                    return trim((string)$name);
                }
            }
            return '';
        };
        $plan = fn(string $name, string $apn, SimpleXMLElement $node, bool $cdma) => [
            'name' => $name,
            'apn' => $apn,
            'username' => trim((string)$node->username),
            'password' => trim((string)$node->password),
            'cdma' => $cdma,
        ];

        $countries = [];
        foreach ($xml->country as $country) {
            $providers = [];
            foreach ($country->provider as $provider) {
                $name = $nameOf($provider);
                $plans = [];
                foreach ($provider->gsm as $gsm) {
                    foreach ($gsm->apn as $apn) {
                        $usage = isset($apn->usage) ? (string)$apn->usage[0]['type'] : '';
                        $value = trim((string)$apn['value']);
                        if (($usage === '' || $usage === 'internet') && $value !== '') {
                            $plans[] = $plan($nameOf($apn) ?: $value, $value, $apn, false);
                        }
                    }
                }
                foreach ($provider->cdma as $cdma) {
                    $plans[] = $plan($nameOf($cdma) ?: $name, '', $cdma, true);
                }
                if ($name !== '' && !empty($plans)) {
                    $providers[] = ['name' => $name, 'plans' => $plans];
                }
            }
            $code = strtoupper(trim((string)$country['code']));
            if ($code !== '' && !empty($providers)) {
                $countries[] = ['code' => $code, 'providers' => $providers];
            }
        }
        return $countries;
    }

    protected function typeOf(array $input): string
    {
        return 'ppp';
    }

    protected function readOwn(SimpleXMLElement $node): array
    {
        $form = [
            'port' => Ppps::split((string)$node->ports)[0] ?? '',
            'initstr' => base64_decode((string)$node->initstr),
        ];
        foreach (self::TEXT_FIELDS as $name => $key) {
            $form[$name] = (string)$node->$key;
        }
        foreach (self::PARAMETERS as $field) {
            $form[$field] = explode(',', (string)$node->$field)[0];
        }
        return $form;
    }

    protected function validate(?SimpleXMLElement $node, array $input, callable $error): void
    {
        $required = gettext('This field is required.');
        $port = $this->text($input, 'port');
        if ($port === '') {
            $error('port', $required);
        } else {
            $this->checkPorts($node, [$port], 'port', $error);
            /* their messages name the port */
            $this->checkParameters(fn(string $field) => $this->text($input, $field), $port, $error);
        }
        if ($this->text($input, 'phone') === '') {
            $error('phone', $required);
        }
        $this->checkWholeNumbers($input, ['apnum', 'pin_wait', 'connect_timeout'], $error);
        $this->checkLines($input, array_keys(self::TEXT_FIELDS), $error);
        if (strpbrk($this->secret($input, 'initstr'), "\n\r") !== false) {
            $error('initstr', gettext('This field contains invalid characters.'));
        }
    }

    protected function clearsPassword(array $input): bool
    {
        return $this->flag($input, 'password_clear');
    }

    protected function apply(SimpleXMLElement $node, array $input): void
    {
        $this->set($node, 'ports', $this->text($input, 'port'));
        foreach (array_merge(self::TEXT_FIELDS, ['initstr', 'provider', 'hostuniq']) as $key) {
            unset($node->$key);
        }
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

        /* no addresses: legacy stores its local and remote IP empty, and no subnets */
        $this->set($node, 'localip', '');
        $this->set($node, 'gateway', '');
        unset($node->subnet, $node->remotenet);
        foreach (self::PARAMETERS as $field) {
            $this->set($node, $field, $this->text($input, $field));
        }
    }
}
