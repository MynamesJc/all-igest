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

$pictureDir = __DIR__ . '/../../assets/uploads/pictures/';
$pictureWeb = '/all-Igest/assets/uploads/pictures/';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    switch ($action) {

        case 'checkupUserByEmail':
            $email = trim($data['email'] ?? '');
            if ($email === '') throw new Exception('Email manquant');

            $stmt = $pdo->prepare("SELECT * FROM users WHERE email = ? AND userProfile IN ('E')");
            $stmt->execute([$email]);
            echo json_encode(['status' => 'success', 'user' => $stmt->fetch(PDO::FETCH_ASSOC) ?: null]);
            break;

        case 'createOwnerMember':
            $ownerId = require_owner();
            $userId  = uuid();

            $pictureUrl = upload_image($pictureDir, $pictureWeb, 'picture');

            try {
                $stmt = $pdo->prepare("INSERT INTO users (userId, ownerId, userProfile, role, userName, picture, adresse, Tel, email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
                $stmt->execute([
                    $userId,
                    $ownerId,
                    $data['userProfile'] ?? null,
                    $data['role'] ?? null,
                    $data['name'] ?? null,
                    $pictureUrl,
                    $data['address'] ?? null,
                    $data['tel'] ?? null,
                    $data['email'] ?? null
                ]);
            } catch (Throwable $e) {
                delete_image($pictureUrl, $pictureDir, $pictureWeb);
                throw $e;
            }

            echo json_encode(['status' => 'success', 'userId' => $userId]);
            break;

        case 'updateOwnerMember':
            $ownerId = require_owner();
            $userId  = trim($data['userId'] ?? '');
            if ($userId === '') throw new Exception('userId manquant');

            $stmt = $pdo->prepare("SELECT picture FROM users WHERE userId = ? AND ownerId = ?");
            $stmt->execute([$userId, $ownerId]);
            $current = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$current) throw new Exception('Membre introuvable');

            $newPicture = upload_image($pictureDir, $pictureWeb, 'picture');

            $fields = [
                'userProfile' => 'userProfile', 'role' => 'role', 'userName' => 'name',
                'adresse' => 'address', 'Tel' => 'tel', 'email' => 'email'
            ];
            $set = [];
            $values = [];
            foreach ($fields as $column => $key) {
                if (isset($data[$key])) {
                    $set[] = "$column = ?";
                    $values[] = $data[$key];
                }
            }
            if ($newPicture) {
                $set[] = "picture = ?";
                $values[] = $newPicture;
            }

            if (!$set) throw new Exception('Rien à modifier');

            $values[] = $userId;
            $values[] = $ownerId;

            try {
                $pdo->prepare("UPDATE users SET " . implode(", ", $set) . " WHERE userId = ? AND ownerId = ?")->execute($values);
            } catch (Throwable $e) {
                delete_image($newPicture, $pictureDir, $pictureWeb);
                throw $e;
            }

            if ($newPicture) delete_image($current['picture'], $pictureDir, $pictureWeb);

            echo json_encode(['status' => 'success', 'picture' => $newPicture ?? $current['picture']]);
            break;

        case 'deleteOwnerMember':
            $ownerId = require_owner();
            $userId  = trim($data['userId'] ?? '');
            if ($userId === '' || $userId === $ownerId) throw new Exception('Suppression impossible');

            $stmt = $pdo->prepare("SELECT picture FROM users WHERE userId = ? AND ownerId = ?");
            $stmt->execute([$userId, $ownerId]);
            $current = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$current) throw new Exception('Membre introuvable');

            $pdo->prepare("DELETE FROM users WHERE userId = ? AND ownerId = ?")->execute([$userId, $ownerId]);
            delete_image($current['picture'], $pictureDir, $pictureWeb);

            echo json_encode(['status' => 'success']);
            break;

        case 'createOwner':
            $userId = uuid();
            $stmt = $pdo->prepare("INSERT INTO users (userId, ownerId, userProfile) VALUES (?, ?, 'A')");
            $stmt->execute([$userId, $userId]);
            echo json_encode(['status' => 'success', 'userId' => $userId]);
            break;

        case 'getUser':
            $userId = trim($data['userId'] ?? '');
            if ($userId === '') throw new Exception('userId manquant');

            $stmt = $pdo->prepare("
                SELECT u.*, s.name AS siteName
                FROM users u
                LEFT JOIN sites s ON s.siteId = u.siteId
                WHERE u.userId = ?
            ");
            $stmt->execute([$userId]);
            echo json_encode(['status' => 'success', 'user' => $stmt->fetch(PDO::FETCH_ASSOC)]);
            break;

        case 'getOwnerUsers':
            $ownerId = trim($data['ownerId'] ?? '');
            if ($ownerId === '') throw new Exception('ownerId manquant');

            $stmt = $pdo->prepare("
                SELECT u.*, s.name AS siteName
                FROM users u
                LEFT JOIN sites s ON s.siteId = u.siteId
                WHERE u.ownerId = ? AND u.userId != u.ownerId
            ");
            $stmt->execute([$ownerId]);
            echo json_encode(['status' => 'success', 'ownerUsers' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        case 'countOwnerUsers':
            $ownerId = trim($data['ownerId'] ?? '');
            if ($ownerId === '') throw new Exception('ownerId manquant');

            $stmt = $pdo->prepare("SELECT COUNT(*) AS ownerUsersCount FROM users WHERE ownerId = ? AND userId != ownerId");
            $stmt->execute([$ownerId]);
            echo json_encode(['status' => 'success', 'ownerUsersCount' => $stmt->fetch(PDO::FETCH_ASSOC)]);
            break;

        case 'assignMemberToSite':
            $ownerId = require_owner();
            $siteId  = trim($data['siteId'] ?? '');
            $userId  = trim($data['userId'] ?? '');
            if ($siteId === '' || $userId === '') throw new Exception('Paramètres manquants');

        
            $stmt = $pdo->prepare(
                "SELECT 1 FROM sites s JOIN entreprises e ON e.entrepId = s.entrepId
                 WHERE s.siteId = ? AND e.ownerId = ?"
            );
            $stmt->execute([$siteId, $ownerId]);
            if (!$stmt->fetchColumn()) throw new Exception('Site non autorisé');

            $stmt = $pdo->prepare("UPDATE users SET siteId = ? WHERE userId = ? AND ownerId = ?");
            $stmt->execute([$siteId, $userId, $ownerId]);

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