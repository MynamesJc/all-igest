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

$imageDir = __DIR__ . '/../../assets/uploads/sites/';
$imageWeb = '/all-Igest/assets/uploads/sites/';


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
            $imageUrl = upload_image($imageDir, $imageWeb,  'image');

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

            $imageUrl = upload_image($imageDir, $imageWeb,  'image') ?? $old['imageSite'];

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