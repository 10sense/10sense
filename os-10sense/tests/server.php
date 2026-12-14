<?php

// Stands in for lighttpd: rewrites /api/* to api.php and passes Authorization on,
// which PHP's built-in server turns into PHP_AUTH_USER instead.
if (isset($_SERVER['PHP_AUTH_USER'])) {
    $_SERVER['HTTP_AUTHORIZATION'] = 'Basic ' . base64_encode(
        $_SERVER['PHP_AUTH_USER'] . ':' . $_SERVER['PHP_AUTH_PW']
    );
}
require __DIR__ . '/phalcon-stub.php';
require '/usr/local/opnsense/www/api.php';
