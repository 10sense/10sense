<?php

namespace OPNsense\Tensense;

use OPNsense\Auth\AuthenticationFactory;
use OPNsense\Core\Backend;
use OPNsense\Core\Config;

/**
 * The choices of the select fields, as value => label.
 */
class Options
{
    private array $cache = [];

    public function get(string $name): array
    {
        return $this->cache[$name] ??= $this->load($name);
    }

    private function load(string $name): array
    {
        if (str_starts_with($name, 'ssh_')) {
            $values = $this->configd('openssh query')[substr($name, 4)] ?? [];
            return array_combine($values, $values);
        }

        switch ($name) {
            case 'timezones':
                return $this->configd('system list timezones');
            case 'locales':
                return $this->configd('system list locales');
            case 'ssl_ciphers':
                return array_map(fn($c) => $c['description'] ?? '', $this->configd('system ssl ciphers'));
            case 'themes':
                $themes = array_map('basename', glob('/usr/local/opnsense/www/themes/*', GLOB_ONLYDIR));
                return array_combine($themes, $themes);
            case 'certificates':
                $result = [];
                foreach (Config::getInstance()->object()->cert as $cert) {
                    $result[(string)$cert->refid] = (string)$cert->descr;
                }
                return $result;
            case 'interfaces':
                $result = [];
                foreach (Config::getInstance()->object()->interfaces->children() as $key => $node) {
                    if (!empty((string)$node->enable) && empty((string)$node->virtual)) {
                        $result[$key] = (string)$node->descr ?: strtoupper($key);
                    }
                }
                return $result;
            case 'groups':
                $result = [];
                foreach (Config::getInstance()->object()->system->group as $group) {
                    $result[(string)$group->name] = (string)$group->name;
                }
                return $result;
            case 'auth_servers':
                return array_map(
                    fn($server) => $server['name'],
                    (new AuthenticationFactory())->listServers('WebGui')
                );
            case 'crypto_modules':
                return $this->kernelModules([
                    'hifn' => gettext('Hifn 7751/7951/7811/7955/7956 Crypto Accelerator'),
                    'padlock' => gettext('Crypto and RNG in VIA C3, C7 and Eden Processors'),
                    'qat' => gettext('Intel QuickAssist Technology'),
                    'safe' => gettext('SafeNet Crypto Accelerator'),
                ]);
            case 'thermal_modules':
                return ['' => gettext('None/ACPI')] + $this->kernelModules([
                    'amdtemp' => gettext('AMD K8, K10 and K11 CPU on-die thermal sensor'),
                    'coretemp' => gettext('Intel Core* CPU on-die thermal sensor'),
                ]);
            case 'deployments':
                return ['production' => gettext('Production'), 'development' => gettext('Development')];
            case 'compression':
                return ['' => gettext('Off'), '1' => gettext('Low'), '5' => gettext('Medium'), '9' => gettext('High')];
            case 'rekeylimits':
                return [
                    '' => gettext('System defaults'),
                    'default 60s' => gettext('60 seconds'),
                    'default 600s' => gettext('10 minutes'),
                    '512M 60s' => gettext('512MB, 60 seconds'),
                    '512M 600s' => gettext('512MB, 10 minutes'),
                    '512M 1h' => gettext('512MB, 1 hour'),
                    '1G 60s' => gettext('1GB, 60 seconds'),
                    '1G 1h' => gettext('1GB, 1 hour'),
                ];
            case 'consoles':
                return [
                    'video' => gettext('VGA Console'),
                    'serial' => gettext('Serial Console'),
                    'efi' => gettext('EFI Console'),
                    'null' => gettext('Mute Console'),
                ];
            case 'secondary_consoles':
                return ['' => gettext('None')] + $this->get('consoles');
            case 'serial_speeds':
                $speeds = ['1500000', '115200', '57600', '38400', '19200', '14400', '9600'];
                return array_combine($speeds, $speeds);
            case 'powerd_modes':
                return [
                    'hadp' => gettext('Hiadaptive'),
                    'adp' => gettext('Adaptive'),
                    'min' => gettext('Minimum'),
                    'max' => gettext('Maximum'),
                ];
            case 'sudo':
                return ['' => gettext('Disallow'), '1' => gettext('Ask password'), '2' => gettext('No password')];
        }
        throw new \LogicException("Unknown option list {$name}");
    }

    private function configd(string $command): array
    {
        return json_decode((new Backend())->configdRun($command), true) ?? [];
    }

    private function kernelModules(array $modules): array
    {
        return array_filter($modules, fn($name) => file_exists("/boot/kernel/{$name}.ko"), ARRAY_FILTER_USE_KEY);
    }
}
