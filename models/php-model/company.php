<?php
header('Content-Type: application/json');
ini_set('display_errors', 0);
error_reporting(E_ALL);
require 'db.php';

$data   = !empty($_POST) ? $_POST : (json_decode(file_get_contents('php://input'), true) ?? []);
$action = $data['action'] ?? null;

if (!$action) {
    echo json_encode(['status' => 'error', 'message' => 'Paramètres manquants']);
    exit;
}

$logoDir  = __DIR__ . '/../../assets/uploads/logos/';
$logoWeb  = '/all-Igest/assets/uploads/logos/';
$logoPath = null;

function uuid() {
    $d = random_bytes(16);
    $d[6] = chr(ord($d[6]) & 0x0f | 0x40);
    $d[8] = chr(ord($d[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($d), 4));
}

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    switch ($action) {

        case 'checkupCompanyByEmail':
            $email = trim($data['email'] ?? '');
            if ($email === '') {
                echo json_encode(['status' => 'error', 'message' => 'Email manquant']);
                break;
            }
            $stmt = $pdo->prepare("SELECT * FROM Entreprises WHERE email = ?");
            $stmt->execute([$email]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            echo json_encode(['status' => 'success', 'company' => $row ?: null]);
            break;

        case 'createCompany':
            $ownerId = trim($data['ownerId'] ?? '');
            $name    = trim($data['name'] ?? '');
            $ifu     = trim($data['ifu'] ?? '');
            $entrepId = uuid();

            if ($ownerId === '' || $name === '') {
                echo json_encode(['status' => 'error', 'message' => 'ownerId ou name manquant']);
                break;
            }

            $stmt = $pdo->prepare("SELECT userId FROM users WHERE userId = ? AND userProfile = 'A'");
            $stmt->execute([$ownerId]);
            if (!$stmt->fetch()) {
                echo json_encode(['status' => 'error', 'message' => 'Owner introuvable']);
                break;
            }

            if ($ifu !== '') {
                $stmt = $pdo->prepare("SELECT entrepId FROM Entreprises WHERE ifu = ?");
                $stmt->execute([$ifu]);
                if ($stmt->fetch()) {
                    echo json_encode(['status' => 'error', 'message' => 'IFU déjà utilisé']);
                    break;
                }
            }

            $logoUrl = null;
            if (!empty($_FILES['logo']) && $_FILES['logo']['error'] !== UPLOAD_ERR_NO_FILE) {
                $file = $_FILES['logo'];

                if ($file['error'] !== UPLOAD_ERR_OK) {
                    echo json_encode(['status' => 'error', 'message' => 'Échec de l\'envoi du logo (code ' . $file['error'] . ')']);
                    break;
                }

                $types = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
                $mime  = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);

                if (!isset($types[$mime])) {
                    echo json_encode(['status' => 'error', 'message' => 'Logo invalide (jpg, png ou webp)']);
                    break;
                }
                if ($file['size'] > 2 * 1024 * 1024) {
                    echo json_encode(['status' => 'error', 'message' => 'Logo trop lourd (2 Mo max)']);
                    break;
                }
                if (!is_dir($logoDir) && !mkdir($logoDir, 0755, true)) {
                    echo json_encode(['status' => 'error', 'message' => 'Dossier des logos inaccessible']);
                    break;
                }

                $filename = bin2hex(random_bytes(12)) . '.' . $types[$mime];
                $logoPath = $logoDir . $filename;
                if (!move_uploaded_file($file['tmp_name'], $logoPath)) {
                    $logoPath = null;
                    echo json_encode(['status' => 'error', 'message' => 'Échec de l\'enregistrement du logo']);
                    break;
                }
                $logoUrl = $logoWeb . $filename;
            }

            $stmt = $pdo->prepare("INSERT INTO Entreprises (entrepId, ownerId, logoUrl, ifu, name, adresse, tel, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            $stmt->execute([
                $entrepId,
                $ownerId,
                $logoUrl,
                $ifu !== '' ? $ifu : null,
                $name,
                $data['adresse'] ?? null,
                $data['tel']     ?? null,
                $data['email']   ?? null
            ]);
            echo json_encode(['status' => 'success', 'entrepId' => $pdo->lastInsertId(), 'logoUrl' => $logoUrl]);
            break;

        case 'getCompanyByOwnerId':
            $ownerId = trim($data['ownerId'] ?? '');
            if ($ownerId === '') {
                echo json_encode(['status' => 'error', 'message' => 'ownerId  manquant']);
                break;
            }
            $stmt = $pdo->prepare("SELECT * FROM entreprises WHERE ownerId = ? ");
            $stmt->execute([$ownerId]);
            $company = $stmt->fetch(PDO::FETCH_ASSOC);
            echo json_encode([
                'status' => 'success',
                'company'   => $company
            ]);
            break;


        default:
            echo json_encode(['status' => 'error', 'message' => 'Action inconnue']);
    }

} catch (Exception $e) {
    if ($logoPath && file_exists($logoPath)) unlink($logoPath);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}