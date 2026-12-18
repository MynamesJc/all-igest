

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

        case 'createOwnerCategory':
            $ownerId  = require_owner();
            $entrepId = trim($data['entrepId'] ?? '');
            $libelle  = trim($data['libelle'] ?? '');
            if ($entrepId === '' || $libelle === '') throw new Exception('Champs requis manquants');

            $stmt = $pdo->prepare("SELECT 1 FROM entreprises WHERE entrepId = ? AND ownerId = ?");
            $stmt->execute([$entrepId, $ownerId]);
            if (!$stmt->fetchColumn()) throw new Exception('Entreprise non autorisée');

            $stmt = $pdo->prepare("SELECT 1 FROM categories WHERE entrepId = ? AND ownerId = ? AND LOWER(libelle) = LOWER(?)");
            $stmt->execute([$entrepId, $ownerId, $libelle]);
            if ($stmt->fetchColumn()) throw new Exception('Cette catégorie existe déjà');

            $categoryId = uuid();
            $stmt = $pdo->prepare("INSERT INTO categories (categoryId, libelle, ownerId, entrepId) VALUES (?, ?, ?, ?)");
            $stmt->execute([$categoryId, $libelle, $ownerId, $entrepId]);

            echo json_encode(['status' => 'success', 'categoryId' => $categoryId]);
            break;

        case 'updateOwnerCategory':
            $ownerId    = require_owner();
            $categoryId = trim($data['categoryId'] ?? '');
            $libelle    = trim($data['libelle'] ?? '');
            if ($categoryId === '' || $libelle === '') throw new Exception('Champs requis manquants');

            $stmt = $pdo->prepare("UPDATE categories SET libelle = ? WHERE categoryId = ? AND ownerId = ?");
            $stmt->execute([$libelle, $categoryId, $ownerId]);

            echo json_encode(['status' => 'success']);
            break;

        case 'createOwnerProduct':
            $ownerId    = require_owner();
            $entrepId   = trim($data['entrepId'] ?? '');
            $categoryId = trim($data['categoryId'] ?? '');
            $libelle    = trim($data['libelle'] ?? '');
            $prixUnit   = $data['prixUnit'] ?? '';
            if ($entrepId === '' || $categoryId === '' || $libelle === '') throw new Exception('Champs requis manquants');
            if (!ctype_digit((string)$prixUnit) || (int)$prixUnit <= 0) throw new Exception('Prix invalide');

            $stmt = $pdo->prepare("SELECT 1 FROM categories WHERE categoryId = ? AND entrepId = ? AND ownerId = ?");
            $stmt->execute([$categoryId, $entrepId, $ownerId]);
            if (!$stmt->fetchColumn()) throw new Exception('Catégorie non autorisée');

            $productId = uuid();
            $imageUrl  = upload_image($imageDir, $imageWeb, 'image');

            $stmt = $pdo->prepare(
                "INSERT INTO products (productId, categoryId, libelle, prixUnit, image, ownerId, entrepId)
                VALUES (?, ?, ?, ?, ?, ?, ?)"
            );
            $stmt->execute([$productId, $categoryId, $libelle, (int)$prixUnit, $imageUrl, $ownerId, $entrepId]);

            echo json_encode(['status' => 'success', 'productId' => $productId]);
            break;

        case 'updateOwnerProduct':
            $ownerId    = require_owner();
            $productId  = trim($data['productId'] ?? '');
            $categoryId = trim($data['categoryId'] ?? '');
            $libelle    = trim($data['libelle'] ?? '');
            $prixUnit   = $data['prixUnit'] ?? '';
            if ($productId === '' || $categoryId === '' || $libelle === '') throw new Exception('Champs requis manquants');
            if (!ctype_digit((string)$prixUnit) || (int)$prixUnit <= 0) throw new Exception('Prix invalide');

            $stmt = $pdo->prepare("SELECT image, entrepId FROM products WHERE productId = ? AND ownerId = ?");
            $stmt->execute([$productId, $ownerId]);
            $old = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$old) throw new Exception('Produit introuvable');

            $stmt = $pdo->prepare("SELECT 1 FROM categories WHERE categoryId = ? AND entrepId = ? AND ownerId = ?");
            $stmt->execute([$categoryId, $old['entrepId'], $ownerId]);
            if (!$stmt->fetchColumn()) throw new Exception('Catégorie non autorisée');

            $newImage = upload_image($imageDir, $imageWeb, 'image');
            $imageUrl = $newImage ?? $old['image'];

            $stmt = $pdo->prepare(
                "UPDATE products SET categoryId = ?, libelle = ?, prixUnit = ?, image = ?
                WHERE productId = ? AND ownerId = ?"
            );
            $stmt->execute([$categoryId, $libelle, (int)$prixUnit, $imageUrl, $productId, $ownerId]);

            if ($newImage) delete_image($old['image'], $imageDir, $imageWeb);

            echo json_encode(['status' => 'success']);
            break;

        case 'deleteOwnerProduct':
            $ownerId   = require_owner();
            $productId = trim($data['productId'] ?? '');
            if ($productId === '') throw new Exception('productId manquant');

            $stmt = $pdo->prepare("SELECT image FROM products WHERE productId = ? AND ownerId = ?");
            $stmt->execute([$productId, $ownerId]);
            $old = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$old) throw new Exception('Produit introuvable');

            $stmt = $pdo->prepare("DELETE FROM products WHERE productId = ? AND ownerId = ?");
            $stmt->execute([$productId, $ownerId]);

            delete_image($old['image'], $imageDir, $imageWeb);

            echo json_encode(['status' => 'success']);
            break;

        case 'getProductById':
            $ownerId   = require_owner();
            $productId = trim($data['productId'] ?? '');
            if ($productId === '') throw new Exception('productId manquant');

            $stmt = $pdo->prepare("SELECT * FROM products WHERE productId = ? AND ownerId = ?");
            $stmt->execute([$productId, $ownerId]);
            $product = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$product) throw new Exception('Produit introuvable');

            echo json_encode(['status' => 'success', 'product' => $product]);
            break;

      
        default:
            echo json_encode(['status' => 'error', 'message' => 'Action inconnue']);
    }

} catch (Throwable $e) {
    error_log($e->getMessage());
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => $e->getMessage()]);
}