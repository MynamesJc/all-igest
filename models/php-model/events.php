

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

$imageDir = __DIR__ . '/../../assets/uploads/events/';
$imageWeb = '/all-Igest/assets/uploads/events/';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    switch ($action) {


        case 'createEvent':
            $entrepId  = trim($data['entrepId'] ?? '');
            $siteId    = trim($data['siteId'] ?? '');
            $userId    = trim($data['userId'] ?? '') ?: null;
            $type      = trim($data['type'] ?? '');
            $motif     = trim($data['motif'] ?? '');
            $productId = trim($data['productId'] ?? '');
            $nature    = trim($data['nature'] ?? '');
            $nombre    = (int)($data['nombre'] ?? 0);
            $amount    = (int)($data['amount'] ?? 0);

            if ($entrepId === '' || $siteId === '') throw new Exception('entrepId ou siteId manquant');
            if (!in_array($type, ['depense', 'evenement'], true)) throw new Exception('Type invalide');
            if ($motif === '') throw new Exception('Motif requis');

            if ($type === 'evenement') {
                if ($productId === '') throw new Exception('Produit requis');
                if (!in_array($nature, ['entrant', 'sortant'], true)) throw new Exception('Nature invalide');
                if ($nombre <= 0) throw new Exception('Nombre invalide');

                $stmt = $pdo->prepare("SELECT prixUnit FROM products WHERE productId = ?");
                $stmt->execute([$productId]);
                $prix = $stmt->fetchColumn();
                if ($prix === false) throw new Exception('Produit introuvable');

                $amount = (int)$prix * $nombre;
            } else {
                if ($amount <= 0) throw new Exception('Montant invalide');
                $productId = null;
                $nature    = null;
                $nombre    = 0;
            }

            $eventId  = uuid();
            $proofUrl = upload_image($imageDir, $imageWeb, 'proof');

            $stmt = $pdo->prepare(
                "INSERT INTO events (eventId, entrepId, siteId, productId, userId, type, nature, nombre, amount, motif, proof)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
            );
            $stmt->execute([$eventId, $entrepId, $siteId, $productId, $userId, $type, $nature, $nombre, $amount, $motif, $proofUrl]);

            echo json_encode(['status' => 'success', 'eventId' => $eventId]);
            break;


        case 'getSiteEvents':
            $entrepId = trim($data['entrepId'] ?? '');
            $siteId   = trim($data['siteId'] ?? '');
            if ($entrepId === '' || $siteId === '') throw new Exception('entrepId ou siteId manquant');

            $from = $data['from'] ?? date('Y-m-d');
            $to   = $data['to'] ?? $from;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception('Date de début invalide');
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception('Date de fin invalide');

            $stmt = $pdo->prepare(
                "SELECT ev.*, u.userName AS cashier
                 FROM events ev
                 LEFT JOIN users u ON u.userId = ev.userId
                 WHERE ev.entrepId = ? AND ev.siteId = ?
                   AND DATE(ev.created_at) BETWEEN ? AND ?
                 ORDER BY ev.created_at DESC"
            );
            $stmt->execute([$entrepId, $siteId, $from, $to]);
            $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($rows as &$r) {
                $r['nombre'] = (int)$r['nombre'];
                $r['amount'] = (int)$r['amount'];
            }
            unset($r);

            echo json_encode(['status' => 'success', 'events' => $rows]);
            break;
        

        case 'updateEvent':
            $entrepId  = trim($data['entrepId'] ?? '');
            $eventId   = trim($data['eventId'] ?? '');
            $type      = trim($data['type'] ?? '');
            $motif     = trim($data['motif'] ?? '');
            $productId = trim($data['productId'] ?? '');
            $nature    = trim($data['nature'] ?? '');
            $nombre    = (int)($data['nombre'] ?? 0);
            $amount    = (int)($data['amount'] ?? 0);

            if ($entrepId === '' || $eventId === '') throw new Exception('entrepId ou eventId manquant');
            if (!in_array($type, ['depense', 'evenement'], true)) throw new Exception('Type invalide');
            if ($motif === '') throw new Exception('Motif requis');

            $stmt = $pdo->prepare("SELECT proof FROM events WHERE eventId = ? AND entrepId = ?");
            $stmt->execute([$eventId, $entrepId]);
            $old = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$old) throw new Exception('Évènement introuvable');

            if ($type === 'evenement') {
                if ($productId === '') throw new Exception('Produit requis');
                if (!in_array($nature, ['entrant', 'sortant'], true)) throw new Exception('Nature invalide');
                if ($nombre <= 0) throw new Exception('Nombre invalide');

                $stmt = $pdo->prepare("SELECT prixUnit FROM products WHERE productId = ?");
                $stmt->execute([$productId]);
                $prix = $stmt->fetchColumn();
                if ($prix === false) throw new Exception('Produit introuvable');

                $amount = (int)$prix * $nombre;
            } else {
                if ($amount <= 0) throw new Exception('Montant invalide');
                $productId = null;
                $nature    = null;
                $nombre    = 0;
            }

            $newProof = upload_image($imageDir, $imageWeb, 'proof');
            $proofUrl = $newProof ?? $old['proof'];

            $stmt = $pdo->prepare(
                "UPDATE events
                SET type = ?, productId = ?, nature = ?, nombre = ?, amount = ?, motif = ?, proof = ?
                WHERE eventId = ? AND entrepId = ?"
            );
            $stmt->execute([$type, $productId, $nature, $nombre, $amount, $motif, $proofUrl, $eventId, $entrepId]);

            if ($newProof) delete_image($old['proof'], $imageDir, $imageWeb);

            echo json_encode(['status' => 'success']);
            break;

        
        case 'deleteEvent':
            $entrepId = trim($data['entrepId'] ?? '');
            $eventId  = trim($data['eventId'] ?? '');
            if ($entrepId === '' || $eventId === '') throw new Exception('entrepId ou eventId manquant');

            $stmt = $pdo->prepare("SELECT proof FROM events WHERE eventId = ? AND entrepId = ?");
            $stmt->execute([$eventId, $entrepId]);
            $old = $stmt->fetch(PDO::FETCH_ASSOC);
            if (!$old) throw new Exception('Évènement introuvable');

            $stmt = $pdo->prepare("DELETE FROM events WHERE eventId = ? AND entrepId = ?");
            $stmt->execute([$eventId, $entrepId]);

            delete_image($old['proof'], $imageDir, $imageWeb);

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