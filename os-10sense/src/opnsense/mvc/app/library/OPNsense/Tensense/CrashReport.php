<?php

namespace OPNsense\Tensense;

use OPNsense\Core\Shell;

/**
 * The crash dumps and PHP errors that the legacy crash_reporter.php shows, sends
 * and deletes.
 *
 * Unlike that page, nothing is deleted unless the upload succeeded (it ignores the
 * result), and the files are packed in a temporary directory instead of in place.
 */
class CrashReport
{
    private const CRASH_DIR = '/var/crash';
    private const PHP_ERRORS = '/var/lib/php/tmp/PHP_errors.log';
    private const DMESG = '/var/run/dmesg.boot';
    private const URL = 'https://crash.opnsense.org/';
    /* larger dumps are not sent */
    private const MAX_FILE = 450000;
    private const MAX_PHP_ERRORS = 1048576;
    /* kept by the system in the crash directory, not part of a crash */
    private const NOT_CRASHES = ['minfree', 'bounds'];

    public function detected(): bool
    {
        return $this->phpErrors() !== '' || !empty($this->crashFiles());
    }

    /** @return array<int, array{title: string, content: string}> what a submission contains */
    public function sections(): array
    {
        $sections = ['System Information' => $this->systemInformation()];
        if (($errors = $this->phpErrors()) !== '') {
            $sections['PHP Errors'] = $errors;
        }
        if (is_file(self::DMESG)) {
            $sections['dmesg.boot'] = (string)file_get_contents(self::DMESG);
        }
        foreach ($this->crashFiles() as $file) {
            $sections[$file] = filesize($file) > self::MAX_FILE ?
                gettext('File too big to process. It will not be submitted automatically.') :
                (string)file_get_contents($file);
        }
        $result = [];
        foreach ($sections as $title => $content) {
            /* dumps may hold bytes that JSON cannot carry */
            $result[] = ['title' => $title, 'content' => trim(mb_convert_encoding($content, 'UTF-8', 'UTF-8'))];
        }
        return $result;
    }

    public function submit(string $email, string $description): bool
    {
        $header = $this->systemInformation();
        if ($email !== '') {
            $header .= "\nEmail {$email}";
        }
        if ($description !== '') {
            $header .= "\nDescription\n\n{$description}";
        }
        $contents = ['crashreport_header.txt' => $header . "\n"];
        if (($errors = $this->phpErrors()) !== '') {
            $contents['PHP_errors.log'] = $errors;
        }
        if (is_file(self::DMESG)) {
            $contents['dmesg.boot'] = (string)file_get_contents(self::DMESG);
        }
        foreach ($this->crashFiles() as $file) {
            if (filesize($file) <= self::MAX_FILE) {
                $contents[basename($file)] = (string)file_get_contents($file);
            }
        }
        if (!$this->upload($contents)) {
            return false;
        }
        $this->dismiss();
        return true;
    }

    public function dismiss(): void
    {
        foreach ($this->crashFiles() as $file) {
            @unlink($file);
        }
        @unlink(self::PHP_ERRORS);
    }

    /** @return string[] */
    private function crashFiles(): array
    {
        return array_values(array_filter(
            glob(self::CRASH_DIR . '/*') ?: [],
            fn(string $file) => is_file($file) && !is_link($file) &&
                !in_array(basename($file), self::NOT_CRASHES)
        ));
    }

    /** The end of the PHP error log, empty when there are no errors. */
    private function phpErrors(): string
    {
        if (!is_file(self::PHP_ERRORS) || is_link(self::PHP_ERRORS)) {
            return '';
        }
        $offset = max(0, filesize(self::PHP_ERRORS) - self::MAX_PHP_ERRORS);
        return trim((string)file_get_contents(self::PHP_ERRORS, false, null, $offset));
    }

    private function systemInformation(): string
    {
        $file = '/usr/local/opnsense/version/core';
        $product = is_file($file) ? json_decode((string)file_get_contents($file), true) : [];
        $plugins = Shell::shell_safe('/usr/local/sbin/pkg-static info -g %s 2> /dev/null', ['os-*'], true);
        $lines = [
            php_uname('v') . ' ' . ($product['CORE_ARCH'] ?? php_uname('m')),
            trim(sprintf(
                '%s %s %s',
                $product['CORE_PRODUCT'] ?? 'OPNsense',
                $product['CORE_PKGVERSION'] ?? '',
                $product['CORE_HASH'] ?? ''
            )),
            empty($plugins) ? '' : 'Plugins ' . implode(' ', $plugins),
            'Time ' . date('r'),
            Shell::shell_safe('/usr/local/bin/openssl version 2> /dev/null | cut -f -2 -d %s', [' ']),
            Shell::shell_safe('/usr/local/bin/python3 -V 2> /dev/null'),
            'PHP ' . PHP_VERSION,
        ];
        return implode("\n", array_filter($lines));
    }

    /** @param array<string, string> $contents file name => content, sent gzipped */
    private function upload(array $contents): bool
    {
        $directory = sys_get_temp_dir() . '/10sense_crash_' . bin2hex(random_bytes(8));
        if (!mkdir($directory, 0700)) {
            return false;
        }
        $post = [];
        $paths = [];
        foreach ($contents as $name => $content) {
            $paths[] = $path = "{$directory}/{$name}.gz";
            file_put_contents($path, gzencode($content));
            $post['file' . count($post)] = curl_file_create($path, 'application/x-gzip', "{$name}.gz");
        }
        $curl = curl_init(self::URL);
        curl_setopt_array($curl, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $post,
            CURLOPT_CONNECTTIMEOUT => 10,
            CURLOPT_TIMEOUT => 60,
            CURLOPT_USERAGENT => 'OPNsense',
        ]);
        $response = curl_exec($curl);
        $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
        array_map('unlink', $paths);
        rmdir($directory);
        return $response !== false && $status >= 200 && $status < 300;
    }
}
