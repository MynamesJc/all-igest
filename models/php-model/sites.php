<?php
header('Content-Type: application/json');
ini_set('display_errors', 0);
error_reporting(E_ALL);
require 'db.php';
require_once __DIR__ . '/session.php';

$data   = !empty($_POST) ? $_POST : (json_decode(file_get_contents('php://input'), true) ?? []);
$action = $data['action'] ?? null;

if (!$action) {
    echo json_encode(['status' => 'error', 'message' => 'Paramètres manquants']);
    exit;
}

$imageDir = __DIR__ . '/../../assets/uploads/sites/';
$imageWeb = '/all-Igest/assets/uploads/sites/';


function upload_image($dir, $web) {
    if (empty($_FILES['imageSite']) || $_FILES['imageSite']['error'] !== UPLOAD_ERR_OK) return null;

    $file  = $_FILES['imageSite'];
    $types = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
    $mime  = (new finfo(FILEINFO_MIME_TYPE))->file($file['tmp_name']);

    if (!isset($types[$mime]))        throw new Exception('Image invalide (jpg, png ou webp)');
    if ($file['size'] > 2*1024*1024)  throw new Exception('Image trop lourde (2 Mo max)');
    if (!is_dir($dir)) mkdir($dir, 0755, true);

    $filename = bin2hex(random_bytes(12)) . '.' . $types[$mime];
    if (!move_uploaded_file($file['tmp_name'], $dir . $filename)) throw new Exception("Échec d'enregistrement de l'image");

    return $web . $filename;
}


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

        case 'getOwnerSites':
            $ownerId = require_owner();
            $stmt = $pdo->prepare(
                "SELECT s.* FROM sites s
                 JOIN entreprises e ON e.entrepId = s.entrepId
                 WHERE e.ownerId = ?
                 ORDER BY s.created_at DESC"
                 
            );
            $stmt->execute([$ownerId]);
            echo json_encode(['status' => 'success', 'ownerSites' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        case 'createOwnerSite':
            $ownerId  = require_owner();
            $entrepId = trim($data['entrepId'] ?? '');
            $name     = trim($data['name'] ?? '');
            if ($entrepId === '' || $name === '') throw new Exception('Champs requis manquants');

            $stmt = $pdo->prepare("SELECT 1 FROM entreprises WHERE entrepId = ? AND ownerId = ?");
            $stmt->execute([$entrepId, $ownerId]);
            if (!$stmt->fetchColumn()) throw new Exception('Entreprise non autorisée');

            $siteId   = uuid();
            $imageUrl = upload_image($imageDir, $imageWeb);

            $stmt = $pdo->prepare("INSERT INTO sites (siteId, name, imageSite, adresse, tel, entrepId) VALUES (?, ?, ?, ?, ?, ?)");
            $stmt->execute([$siteId, $name, $imageUrl, $data['adresse'] ?? null, $data['tel'] ?? null, $entrepId]);

            echo json_encode(['status' => 'success', 'siteId' => $siteId]);
            break;

        case 'updateOwnerSite':
            $ownerId = require_owner();
            $siteId  = trim($data['siteId'] ?? '');
            $name    = trim($data['name'] ?? '');
            if ($siteId === '' || $name === '') throw new Exception('Champs requis manquants');

            $stmt = $pdo->prepare(
                "SELECT s.imageSite FROM sites s
                 JOIN entreprises e ON e.entrepId = s.entrepId
                 WHERE s.siteId = ? AND e.ownerId = ?"
            );
            $stmt->execute([$siteId, $ownerId]);
            $old = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$old) throw new Exception('Site introuvable');

            $imageUrl = upload_image($imageDir, $imageWeb) ?? $old['imageSite'];

            $stmt = $pdo->prepare("UPDATE sites SET name = ?, adresse = ?, tel = ?, imageSite = ? WHERE siteId = ?");
            $stmt->execute([$name, $data['adresse'] ?? null, $data['tel'] ?? null, $imageUrl, $siteId]);

            echo json_encode(['status' => 'success']);
            break;
            

        case 'deleteOwnerSite':
            $ownerId = require_owner();
            $siteId  = trim($data['siteId'] ?? '');
            if ($siteId === '') throw new Exception('siteId manquant');

            $stmt = $pdo->prepare(
                "DELETE s FROM sites s
                 JOIN entreprises e ON e.entrepId = s.entrepId
                 WHERE s.siteId = ? AND e.ownerId = ?"
            );
            $stmt->execute([$siteId, $ownerId]);

            echo json_encode(['status' => 'success']);
            break;

        default:
            echo json_encode(['status' => 'error', 'message' => 'Action inconnue']);
    }

} catch (Throwable $e) {
    error_log($e->getMessage());
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}