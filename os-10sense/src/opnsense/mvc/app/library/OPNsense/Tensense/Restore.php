<?php

namespace OPNsense\Tensense;

use OPNsense\Backup\Local;
use OPNsense\Core\AppConfig;
use OPNsense\Core\Backend;
use OPNsense\Core\Config;

/**
 * Restores an uploaded configuration, whole or in areas, as the legacy
 * diag_backup.php does. What only legacy PHP can do afterwards (migrations, graph
 * data, the check for missing interfaces) runs in scripts/OPNsense/Tensense/finish_restore.php.
 */
class Restore
{
    /* what "keep the console settings" keeps, under <system> */
    private const CONSOLE = [
        'usevirtualterminal',
        'primaryconsole',
        'secondaryconsole',
        'serialspeed',
        'serialusb',
        'disableconsolemenu',
    ];

    /**
     * @return array area => label. An area is a comma separated list of the dot
     * separated config paths that are restored together.
     */
    public function areas(): array
    {
        /* those not suitable for config sync */
        $areas = [
            'bridges' => gettext('Bridge Devices'),
            'gifs' => gettext('GIF Devices'),
            'interfaces' => gettext('Interfaces'),
            'laggs' => gettext('LAGG Devices'),
            'ppps' => gettext('Point-to-Point Devices'),
            'rrddata' => gettext('RRD Data'),
            'vlans' => gettext('VLAN Devices'),
            'wireless' => gettext('Wireless Devices'),
        ];
        /* and those the system and its plugins can sync */
        $sync = json_decode((new Backend())->configdRun('10sense restore areas'), true) ?: [];
        foreach ($sync as $item) {
            if (!empty($item['section'])) {
                $areas[$item['section']] = $item['description'] ?? $item['section'];
            }
        }
        natcasesort($areas);
        return $areas;
    }

    /**
     * @param array<string, string> $input content, password, areas (comma separated
     *   keys of areas(), or empty for everything), reboot, keep_console, flush_history
     * @return array the API answer
     */
    public function run(array $input): array
    {
        $content = $input['content'] ?? '';
        $password = $input['password'] ?? '';
        if (trim($content) === '') {
            return $this->rejected('content', gettext('Choose a configuration file.'));
        }
        if ($password !== '') {
            $content = (string)(new Local())->decrypt($content, $password);
            if ($content === '') {
                return $this->rejected('password', gettext('The uploaded file could not be decrypted.'));
            }
        } elseif (str_starts_with(ltrim($content), '---- BEGIN config.xml ----')) {
            return $this->rejected('password', gettext('You must supply the password for decryption.'));
        }
        $xml = $this->parse($content);
        if ($xml === null) {
            return $this->rejected('content', gettext('The selected config file could not be parsed.'));
        }

        $selected = $this->selectedAreas($input['areas'] ?? '');
        if ($selected === null) {
            return $this->rejected('areas', gettext('This option is not available.'));
        }
        if (empty($selected)) {
            if (!isset($xml->system) || !$this->restoreAll($content, ($input['keep_console'] ?? '1') === '1')) {
                return $this->rejected('content', gettext('The configuration could not be restored.'));
            }
        } else {
            $missing = array_filter($selected, fn(string $area) => empty($this->present($xml, $area)), ARRAY_FILTER_USE_KEY);
            if (!empty($missing)) {
                return $this->rejected('areas', sprintf(
                    gettext('At least one requested restore area could not be found: %s.'),
                    implode(', ', $missing)
                ));
            }
            $this->restoreAreas($xml, array_keys($selected));
        }

        return $this->finish(
            ($input['reboot'] ?? '1') === '1',
            /* the history is only cleared by default when everything was replaced */
            ($input['flush_history'] ?? (empty($selected) ? '1' : '0')) === '1'
        );
    }

    private function rejected(string $field, string $message): array
    {
        return ['result' => 'failed', 'validations' => ["restore.{$field}" => $message]];
    }

    private function parse(string $content): ?\SimpleXMLElement
    {
        $previous = libxml_use_internal_errors(true);
        $xml = simplexml_load_string(trim($content), \SimpleXMLElement::class, LIBXML_NOBLANKS | LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        return $xml !== false && $xml->getName() === 'opnsense' ? $xml : null;
    }

    /**
     * Area keys hold commas themselves, so the list is matched against the known
     * ones rather than split.
     * @return array|null area => label, null when something is unknown
     */
    private function selectedAreas(string $list): ?array
    {
        $rest = ",{$list},";
        $areas = $this->areas();
        /* longest first: one area may be part of another */
        uksort($areas, fn($a, $b) => strlen($b) <=> strlen($a));
        $selected = [];
        foreach ($areas as $area => $label) {
            if (str_contains($rest, ",{$area},")) {
                $selected[$area] = $label;
                $rest = str_replace(",{$area},", ',', $rest);
            }
        }
        return trim($rest, ',') === '' ? $selected : null;
    }

    /** @return string[] the paths of the area that the file has */
    private function present(\SimpleXMLElement $xml, string $area): array
    {
        return array_values(array_filter(
            explode(',', $area),
            fn(string $section) => !empty($xml->xpath(str_replace('.', '/', $section)))
        ));
    }

    private function restoreAll(string $content, bool $keepConsole): bool
    {
        $config = Config::getInstance();
        $console = [];
        foreach (self::CONSOLE as $name) {
            $system = $config->object()->system;
            $console[$name] = isset($system->$name) ? (string)$system->$name : null;
        }

        $file = tempnam((new AppConfig())->application->tempDir, '10sense-restore-');
        file_put_contents($file, $content);
        /* puts the current configuration back when the new one does not load */
        $restored = $config->restoreBackup($file);
        unlink($file);
        if (!$restored) {
            return false;
        }

        if ($keepConsole) {
            $system = $config->object()->system;
            foreach ($console as $name => $value) {
                /* the legacy page removes a setting from the wrong element, so it survives there */
                if ($value === null) {
                    unset($system->$name);
                } else {
                    $system->$name = $value;
                }
            }
        }
        /* also records the restore in the configuration history */
        $config->save();
        return true;
    }

    /** Replaces the paths of each area with what the file has; a path it lacks is removed. */
    private function restoreAreas(\SimpleXMLElement $xml, array $areas): void
    {
        $config = Config::getInstance()->lock();
        $root = dom_import_simplexml($config->object());
        $source = dom_import_simplexml($xml);
        foreach ($areas as $area) {
            foreach (explode(',', $area) as $section) {
                $path = explode('.', $section);
                $name = array_pop($path);
                $from = $this->descend($source, $path);
                $replacements = $from === null ? [] : $this->children($from, $name);
                $into = $this->descend($root, $path, !empty($replacements));
                if ($into === null) {
                    continue;
                }
                foreach ($this->children($into, $name) as $old) {
                    $into->removeChild($old);
                }
                foreach ($replacements as $new) {
                    $into->appendChild($into->ownerDocument->importNode($new, true));
                }
            }
        }
        $config->save();
        $config->unlock();
    }

    private function descend(\DOMElement $node, array $path, bool $create = false): ?\DOMElement
    {
        foreach ($path as $name) {
            $next = $this->children($node, $name)[0] ?? null;
            if ($next === null) {
                if (!$create) {
                    return null;
                }
                $next = $node->appendChild($node->ownerDocument->createElement($name));
            }
            $node = $next;
        }
        return $node;
    }

    /** @return \DOMElement[] */
    private function children(\DOMElement $node, string $name): array
    {
        return array_values(array_filter(
            iterator_to_array($node->childNodes, false),
            fn($child) => $child instanceof \DOMElement && $child->tagName === $name
        ));
    }

    private function finish(bool $reboot, bool $flushHistory): array
    {
        $backend = new Backend();
        $output = json_decode(trim($backend->configdRun('10sense restore finish')), true);
        $finished = isset($output['interface_mismatch']);
        $mismatch = $finished && $output['interface_mismatch'];
        Config::getInstance()->forceReload();

        if ($flushHistory) {
            $backend->configdRun('system flush config_history');
            Config::getInstance()->save();
        }
        /* with missing interfaces the firewall may not be reachable after a reboot */
        $reboot = $reboot && $finished && !$mismatch;
        if ($reboot) {
            $backend->configdRun('system reboot', true);
        }
        return [
            'result' => 'saved',
            'finished' => $finished ? '1' : '0',
            'interface_mismatch' => $mismatch ? '1' : '0',
            'rebooting' => $reboot ? '1' : '0',
        ];
    }
}
