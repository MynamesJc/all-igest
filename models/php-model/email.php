<?php
header('Content-Type: application/json');
ini_set('display_errors', 0);
require 'config.php';

$data   = json_decode(file_get_contents('php://input'), true);
$action = $data['action'] ?? null;
$email  = trim($data['email'] ?? '');
$name   = htmlspecialchars($data['userName'] ?? 'Utilisateur');

if (!$action || $email === '') {
    echo json_encode(['status' => 'error', 'message' => 'Paramètres manquants']);
    exit;
}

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
        CURLOPT_POSTFIELDS     => json_encode([
            'sender'      => ['name' => $appName, 'email' => $mailFrom],
            'to'          => [['email' => $to, 'name' => $name]],
            'subject'     => $subject,
            'htmlContent' => $html
        ]),
        CURLOPT_HTTPHEADER     => ['accept: application/json', 'api-key: ' . $brevoKey, 'content-type: application/json']
    ]);
    curl_exec($ch);
    $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    return $code === 201;
}

function sendAuthCode($email, $name, $code) {
    global $appName;
    return sendMail($email, $name, "$appName — Code d'authentification", layout(
        "<p>Bonjour $name,</p><p>Votre code :</p>
         <p style='font-size:34px;font-weight:800;letter-spacing:8px;color:#80A5D7'>$code</p>
         <p>Valable 4 minutes. Ne le partagez pas.</p>"
    ));
}

function sendWelcome($email, $name) {
    global $appName;
    return sendMail($email, $name, "Bienvenue sur $appName", layout(
        "<p>Bienvenue $name !</p><p>Votre compte a été créé avec succès.</p>"
    ));
}

function sendNotice($email, $name, $subject, $message) {
    return sendMail($email, $name, $subject, layout("<p>Bonjour $name,</p><p>" . htmlspecialchars($message) . "</p>"));
}

switch ($action) {
    case 'sendAuthCode':
        $code = trim($data['code'] ?? '');
        $ok   = $code !== '' && sendAuthCode($email, $name, $code);
        break;
    case 'sendWelcome':
        $ok = sendWelcome($email, $name);
        break;
    case 'sendNotice':
        $ok = sendNotice($email, $name, $data['subject'] ?? 'Notification', $data['message'] ?? '');
        break;
    default:
        echo json_encode(['status' => 'error', 'message' => 'Action inconnue']);
        exit;
}

echo json_encode($ok
    ? ['status' => 'success', 'message' => 'Email envoyé']
    : ['status' => 'error',   'message' => 'Échec envoi']);