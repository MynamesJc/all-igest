
<?php
if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        // 'secure' => true,   // à activer en HTTPS
    ]);
    session_start();
}

function require_owner(): string {
    $ownerId = $_SESSION['ownerId'] ?? '';
    if ($ownerId === '') {
        http_response_code(401);
        echo json_encode(['status' => 'error', 'message' => 'Non authentifié']);
        exit;
    }
    return $ownerId;
}