<?php

namespace OPNsense\Tensense;

/**
 * Every setting the endpoint serves, as page => tab => field, mirroring the 10sense
 * GUI's /settings/<page>/<tab> routes and field names. Each field says where it
 * lives in config.xml, how upstream encodes it there, which core privilege guards
 * it and what has to be reapplied after it changes.
 *
 * Sources: system_general.php, system_advanced_admin.php, system_advanced_misc.php
 * and diag_backup.php.
 */
class SettingsMap
{
    /* the core privilege of the legacy page that edits a setting */
    private const GENERAL = 'page-system-generalsetup';
    private const ADMIN = 'page-system-advanced-admin';
    private const MISC = 'page-system-advanced-misc';
    private const BACKUP = 'page-diagnostics-backup-restore';

    /* apply groups, see Pending::COMMANDS */
    private const SYSTEM = ['system'];
    private const ACCESS = ['access'];
    private const WEBGUI = ['access', 'webgui'];
    private const HARDWARE = ['hardware'];

    public static function fields(): array
    {
        $general = fn(array $field) => $field + ['priv' => self::GENERAL, 'apply' => self::SYSTEM];
        $web = fn(array $field) => $field + ['priv' => self::ADMIN, 'apply' => self::WEBGUI];
        $admin = fn(array $field) => $field + ['priv' => self::ADMIN, 'apply' => self::ACCESS];
        $misc = fn(array $field) => $field + ['priv' => self::MISC, 'apply' => self::HARDWARE];

        return [
            'general' => [
                'identity' => [
                    'hostname' => $general(self::text('system/hostname', 'hostname', true)),
                    'domain' => $general(self::text('system/domain', 'domain', true)),
                    'timezone' => $general(self::select('system/timezone', 'timezones', 'Etc/UTC')),
                    /* edited on the Admin Access page upstream, hence its privilege */
                    'deployment' => $web(self::select('system/deployment', 'deployments', 'production', 'production')),
                ],
                'network' => [
                    'prefer_ipv4' => $general(self::flag('system/prefer_ipv4')),
                    'dnsservers' => $general(['type' => 'dnsservers']),
                    'dnssearchdomain' => $general(self::text('system/dnssearchdomain', 'search_domains')),
                    'dnsallowoverride' => $general(self::flag('system/dnsallowoverride', ['off' => '0', 'truthy' => true])),
                    'dnslocalhost' => $general(self::flag('system/dnslocalhost')),
                    'gw_switch_default' => $general(self::flag('system/gw_switch_default')),
                ],
                'appearance' => [
                    /* read on every page load, so there is nothing to reapply */
                    'language' => ['apply' => []] + $general(self::select('system/language', 'locales', 'en_US')),
                    'theme' => ['apply' => []] + $general(self::select('theme', 'themes', 'opnsense')),
                ],
            ],
            'management' => [
                'web' => [
                    'ssl_certref' => $web(self::select('system/webgui/ssl-certref', 'certificates', '')),
                    'webguiport' => $web(self::text('system/webgui/port', 'port')),
                    'webguiinterfaces' => $web(self::multi('system/webgui/interfaces', 'interfaces')),
                    /* the GUI phrases these three positively, upstream stores the opposite */
                    'http_redirect' => $web(self::flag('system/webgui/disablehttpredirect', ['invert' => true])),
                    'dns_rebind_check' => $admin(self::flag('system/webgui/nodnsrebindcheck', ['invert' => true])),
                    'http_referer_check' => $admin(self::flag('system/webgui/nohttpreferercheck', ['invert' => true])),
                    'session_timeout' => $web(self::text('system/webgui/session_timeout', 'positive')),
                    'login_messages' => $admin(self::flag('system/webgui/quietlogin')),
                    'ssl_ciphers' => $web(self::multi('system/webgui/ssl-ciphers', 'ssl_ciphers', ':')),
                    'ssl_hsts' => $web(self::flag('system/webgui/ssl-hsts')),
                    'althostnames' => $admin(self::text('system/webgui/althostnames', 'hostnames')),
                    'compression' => $web(self::select('system/webgui/compression', 'compression', '')),
                    'httpaccesslog' => $web(self::flag('system/webgui/httpaccesslog')),
                    'loglighttpd' => $web(self::flag('syslog/nologlighttpd', ['invert' => true, 'truthy' => true])),
                ],
                'ssh' => [
                    'enablesshd' => $admin(self::flag('system/ssh/enabled', ['on' => 'enabled', 'truthy' => true])),
                    'sshport' => $admin(self::text('system/ssh/port', 'port')),
                    'sshinterfaces' => $admin(self::multi('system/ssh/interfaces', 'interfaces')),
                    'sshdpermitrootlogin' => $admin(self::flag('system/ssh/permitrootlogin')),
                    'sshpasswordauth' => $admin(self::flag('system/ssh/passwordauth')),
                    'ssh_kex' => $admin(self::multi('system/ssh/kex', 'ssh_kex')),
                    'ssh_ciphers' => $admin(self::multi('system/ssh/ciphers', 'ssh_cipher')),
                    'ssh_macs' => $admin(self::multi('system/ssh/macs', 'ssh_mac')),
                    'ssh_keys' => $admin(self::multi('system/ssh/keys', 'ssh_key')),
                    'ssh_keysig' => $admin(self::multi('system/ssh/keysig', 'ssh_key-sig')),
                    'ssh_rekeylimit' => $admin(self::select('system/ssh/rekeylimit', 'rekeylimits', '')),
                ],
                'console' => [
                    'primaryconsole' => $admin(self::select('system/primaryconsole', 'consoles', 'video')),
                    'secondaryconsole' => $admin(self::select('system/secondaryconsole', 'secondary_consoles', '')),
                    'serialspeed' => $admin(self::select('system/serialspeed', 'serial_speeds', '115200')),
                    'serialusb' => $admin(self::flag('system/serialusb', ['truthy' => true])),
                    'console_menu_password' => $admin(self::flag('system/disableconsolemenu')),
                    'autologout' => $admin(self::text('system/autologout', 'positive')),
                ],
            ],
            'hardware' => [
                'performance' => [
                    'crypto_hardware' => $misc(self::multi('system/crypto_hardware', 'crypto_modules')),
                    'thermal_hardware' => $misc(self::select('system/thermal_hardware', 'thermal_modules', '')),
                    'powerd_enable' => $misc(self::flag('system/powerd_enable')),
                    'powerd_ac_mode' => $misc(self::select('system/powerd_ac_mode', 'powerd_modes', 'hadp')),
                    'powerd_battery_mode' => $misc(self::select('system/powerd_battery_mode', 'powerd_modes', 'hadp')),
                    'disablebeep' => $misc(self::flag('system/disablebeep')),
                ],
                'storage' => [
                    'use_mfs_var' => $misc(self::flag('system/use_mfs_var')),
                    'max_mfs_var' => $misc(self::text('system/max_mfs_var', 'percent')),
                    'use_mfs_tmp' => $misc(self::flag('system/use_mfs_tmp')),
                    'max_mfs_tmp' => $misc(self::text('system/max_mfs_tmp', 'percent')),
                ],
            ],
            'authentication' => [
                'policy' => [
                    'authmode' => $admin(self::multi('system/webgui/authmode', 'auth_servers')),
                    'sudo_allow_wheel' => $admin(self::select('system/sudo_allow_wheel', 'sudo', '')),
                    /* a list of groups upstream, although the GUI shows a checkbox so far */
                    'user_allow_gen_token' => $admin(self::multi('system/user_allow_gen_token', 'groups')),
                    'noroot' => $web(self::flag('system/webgui/noroot')),
                ],
            ],
            'backup' => [
                'backups' => [
                    'count' => ['priv' => self::BACKUP, 'apply' => []] + self::text('system/backupcount', 'positive'),
                ],
            ],
        ];
    }

    private static function text(string $path, string $check, bool $required = false): array
    {
        return ['type' => 'text', 'path' => $path, 'check' => $check, 'required' => $required];
    }

    /**
     * A checkbox. By default the element's presence means "on" and "off" removes it.
     * `truthy`: an empty or "0" element is off. `invert`: the element means "off" in
     * the GUI. `on` / `off`: what to store, null removes the element.
     */
    private static function flag(string $path, array $encoding = []): array
    {
        return ['type' => 'flag', 'path' => $path] + $encoding +
            ['invert' => false, 'truthy' => false, 'on' => '1', 'off' => null];
    }

    /**
     * One choice. `$default` is what an absent element means; choosing `$remove`
     * deletes the element, as does choosing the empty option.
     */
    private static function select(string $path, string $options, string $default, ?string $remove = null): array
    {
        return ['type' => 'select', 'path' => $path, 'options' => $options, 'default' => $default, 'remove' => $remove];
    }

    private static function multi(string $path, string $options, string $separator = ','): array
    {
        return ['type' => 'multi', 'path' => $path, 'options' => $options, 'separator' => $separator];
    }
}
