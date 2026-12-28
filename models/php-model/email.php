<?php
require_once __DIR__ . '/config.php';

function layout($content) {
    global $appName;
    return "<div style='font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px'>
        <h2 style='color:#80A5D7'>$appName</h2>$content
        <p style='color:#999;font-size:11px'>Email automatique, ne pas répondre.</p></div>";
}

function sendMail($to, $name, $subject, $html) {
    global $brevoKey, $mailFrom, $appName;
    $ch = curl_init('https://api.brevo.com/v3/smtp/email');
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_POSTFIELDS     => json_encode([
            'sender'      => ['name' => $appName, 'email' => $mailFrom],
            'to'          => [['email' => $to, 'name' => $name]],
            'subject'     => $subject,
            'htmlContent' => $html
        ]),
        CURLOPT_HTTPHEADER     => ['accept: application/json', 'api-key: ' . $brevoKey, 'content-type: application/json']
    ]);
    $response = curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if ($code !== 201) error_log("Brevo $code : $response " . curl_error($ch));
    curl_close($ch);
    return $code === 201;
}

function sendAuthCode($email, $name, $code) {
    global $appName;
    $name = htmlspecialchars($name);
    return sendMail($email, $name, "$appName — Code d'authentification", layout(
        "<p>Bonjour $name,</p><p>Votre code :</p>
         <p style='font-size:34px;font-weight:800;letter-spacing:8px;color:#80A5D7'>$code</p>
         <p>Valable 4 minutes. Ne le partagez pas.</p>"
    ));
}

function sendWelcome($email, $name) {
    global $appName;
    $name = htmlspecialchars($name);
    return sendMail($email, $name, "Bienvenue sur $appName", layout(
        "<p>Bienvenue $name !</p><p>Votre compte a été créé avec succès.</p>"
    ));
}