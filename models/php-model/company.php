<?php
header('Content-Type: application/json');
ini_set('display_errors', 0);
error_reporting(E_ALL);
require 'db.php';
require_once __DIR__ . '/session.php';
require_once __DIR__ . '/utilities.php';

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
            $input    = !empty($_POST) ? $_POST : ($data ?? []);
            $ownerId  = trim($input['ownerId'] ?? '');
            $name     = trim($input['name'] ?? '');
            $ifu      = trim($input['ifu'] ?? '');
            $entrepId = uuid();
            $logoUrl  = null;

            try {
                if ($ownerId === '' || $name === '') throw new Exception('ownerId ou name manquant');

                $stmt = $pdo->prepare("SELECT userId FROM users WHERE userId = ? AND userProfile = 'A'");
                $stmt->execute([$ownerId]);
                if (!$stmt->fetch()) throw new Exception('Owner introuvable');

                if ($ifu !== '') {
                    $stmt = $pdo->prepare("SELECT entrepId FROM Entreprises WHERE ifu = ?");
                    $stmt->execute([$ifu]);
                    if ($stmt->fetch()) throw new Exception('IFU déjà utilisé');
                }

                $logoUrl = upload_image($logoDir, $logoWeb, 'logo');

                $stmt = $pdo->prepare("INSERT INTO Entreprises (entrepId, ownerId, logoUrl, ifu, name, adresse, tel, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([
                    $entrepId,
                    $ownerId,
                    $logoUrl,
                    $ifu !== '' ? $ifu : null,
                    $name,
                    $input['adresse'] ?? null,
                    $input['tel'] ?? null,
                    $input['email'] ?? null
                ]);

                echo json_encode(['status' => 'success', 'entrepId' => $entrepId, 'logoUrl' => $logoUrl]);
            } catch (Throwable $e) {
                if ($logoUrl) delete_image($logoUrl, $logoDir, $logoWeb);
                echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
            }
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