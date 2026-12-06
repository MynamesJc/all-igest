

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


$imageDir = __DIR__ . '/../../assets/uploads/products/';
$imageWeb = '/all-Igest/assets/uploads/products/';


try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    switch ($action) {

        case 'getOwnerProductsCategories':
            $ownerId  = require_owner();
            $entrepId = trim($data['entrepId'] ?? '');
            if ($entrepId === '') throw new Exception('entrepId manquant');

            $stmt = $pdo->prepare(
                "SELECT * FROM categories
                WHERE ownerId = ? AND entrepId = ?
                ORDER BY created_at DESC"
            );
            $stmt->execute([$ownerId, $entrepId]);

            echo json_encode([
                'status' => 'success',
                'ownerProductsCategories' => $stmt->fetchAll(PDO::FETCH_ASSOC)
            ]);
            break;

        case 'getOwnerProducts':
            $ownerId  = require_owner();
            $entrepId = trim($data['entrepId'] ?? '');
            if ($entrepId === '') throw new Exception('entrepId manquant');

            $stmt = $pdo->prepare(
                "SELECT * FROM products
                WHERE ownerId = ? AND entrepId = ?
                ORDER BY created_at DESC"
            );
            $stmt->execute([$ownerId, $entrepId]);

            echo json_encode([
                'status' => 'success',
                'ownerProducts' => $stmt->fetchAll(PDO::FETCH_ASSOC)
            ]);
            break;

      
        default:
            echo json_encode(['status' => 'error', 'message' => 'Action inconnue']);
    }

} catch (Throwable $e) {
    error_log($e->getMessage());
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}