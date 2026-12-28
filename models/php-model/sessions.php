<?php
header('Content-Type: application/json');
ini_set('display_errors', 0);
error_reporting(E_ALL);
require 'db.php';
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/email.php';

$data   = json_decode(file_get_contents('php://input'), true) ?? [];
$action = $data['action'] ?? null;

if (!$action) {
    echo json_encode(['status' => 'error', 'message' => 'Paramètres manquants']);
    exit;
}

function auth_code(): string {
    return str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
}

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    switch ($action) {

        case 'createSession':
            $userId = trim($data['userId'] ?? '');
            if ($userId === '') {
                echo json_encode(['status' => 'error', 'message' => 'userId manquant']);
                break;
            }
            $st = $pdo->prepare("SELECT u.userName, COALESCE(NULLIF(u.email, ''), c.email) AS email FROM users u LEFT JOIN entreprises c ON c.ownerId = u.userId WHERE u.userId = ? LIMIT 1");
            $st->execute([$userId]);
            $to = $st->fetch(PDO::FETCH_ASSOC);

            if (!$to || empty($to['email'])) {
                echo json_encode(['status' => 'error', 'message' => 'Aucun email pour ce compte']);
                break;
            }

            $pdo->prepare("UPDATE sessions SET state = 'expired' WHERE userId = ? AND state = 'live'")
                ->execute([$userId]);

            $authcode = auth_code();
            $stmt = $pdo->prepare("INSERT INTO sessions (authcode, userId, userStatut, state) VALUES (?, ?, 'disconnected', 'live')");
            $stmt->execute([$authcode, $userId]);

            if (!sendAuthCode($to['email'], $to['userName'] ?: 'Utilisateur', $authcode)) {
                echo json_encode(['status' => 'error', 'message' => "Échec de l'envoi du code"]);
                break;
            }

            echo json_encode([
                'status'    => 'success',
                'message'   => 'Code envoyé par email',
                'sessionId' => $pdo->lastInsertId()
            ]);
            break;

        case 'login':
            $authcode = trim($data['authcode'] ?? '');
            if ($authcode === '') {
                echo json_encode(['status' => 'error', 'message' => 'authcode manquant']);
                break;
            }

            $stmt = $pdo->prepare("SELECT * FROM sessions WHERE authcode = ? AND state = 'live' LIMIT 1");
            $stmt->execute([$authcode]);
            $session = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$session) {
                echo json_encode(['status' => 'error', 'message' => 'Code invalide ou expiré']);
                break;
            }

            $u = $pdo->prepare("SELECT userId, ownerId, userProfile FROM users WHERE userId = ?");
            $u->execute([$session['userId']]);
            $account = $u->fetch(PDO::FETCH_ASSOC);

            if (!$account) {
                echo json_encode(['status' => 'error', 'message' => 'Utilisateur introuvable']);
                break;
            }

            $pdo->prepare("UPDATE sessions SET userStatut = 'connected' WHERE sessionId = ?")
                ->execute([$session['sessionId']]);

            session_regenerate_id(true);
            $_SESSION['userId']  = $account['userId'];
            $_SESSION['ownerId'] = $account['ownerId'] ?: $account['userId'];

            $session['userStatut'] = 'connected';
            echo json_encode(['status' => 'success', 'message' => 'Authentifié avec succès', 'session' => $session]);
            break;

        case 'logout':
            $userId = $_SESSION['userId'] ?? ($data['userId'] ?? '');
            if ($userId === '') {
                echo json_encode(['status' => 'error', 'message' => 'userId manquant']);
                break;
            }

            $pdo->prepare("UPDATE sessions SET userStatut = 'disconnected' WHERE userId = ? AND state = 'live'")
                ->execute([$userId]);

            $_SESSION = [];
            session_destroy();

            echo json_encode(['status' => 'success', 'message' => 'Déconnecté']);
            break;

        case 'getUserSession':
            $userId = trim($data['userId'] ?? '');
            if ($userId === '') {
                echo json_encode(['status' => 'error', 'message' => 'userId manquant']);
                break;
            }

            $stmt = $pdo->prepare("SELECT * FROM sessions WHERE userId = ? ORDER BY sessionId DESC LIMIT 1");
            $stmt->execute([$userId]);
            $session = $stmt->fetch(PDO::FETCH_ASSOC);

            echo json_encode(['status' => 'success', 'session' => $session ?: null]);
            break;

        default:
            echo json_encode(['status' => 'error', 'message' => 'Action inconnue']);
    }

}catch (Throwable $e) {
    error_log($e->getMessage());
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => basename($e->getFile()) . ':' . $e->getLine() . ' ' . $e->getMessage()]);
}