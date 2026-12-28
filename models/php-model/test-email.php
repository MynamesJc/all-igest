<?php
require_once __DIR__ . '/email.php';

$log = __DIR__ . '/brevo.log';
ini_set('log_errors', '1');
ini_set('error_log', $log);

var_dump(sendAuthCode("jeanchristelsinzogan@gmail.com", "Jean", "123456"));

echo "<pre>" . htmlspecialchars(file_exists($log) ? file_get_contents($log) : "Aucun log") . "</pre>";