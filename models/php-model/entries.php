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

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $entrepId = $data["entrepId"] ?? "";
    if ($entrepId === "") throw new Exception("entrepId manquant");

    switch ($action) {

        case "createEntry":
            $siteId    = $data["siteId"] ?? "";
            $productId = $data["productId"] ?? "";
            $userId    = $data["userId"] ?? null;
            $supplier  = trim($data["supplier"] ?? "");
            $quantity  = $data["quantity"] ?? "";

            if ($siteId === "" || $productId === "") throw new Exception("siteId ou productId manquant");
            if ($supplier === "") throw new Exception("Fournisseur requis");
            if (!ctype_digit((string)$quantity) || (int)$quantity <= 0) throw new Exception("Quantité invalide");

            $st = $pdo->prepare("
                SELECT entryId FROM stock_entries
                WHERE entrepId = ? AND siteId = ? AND productId = ? AND DATE(created_at) = CURDATE()
                LIMIT 1");
            $st->execute([$entrepId, $siteId, $productId]);
            $existing = $st->fetchColumn();

            if ($existing) {
                $st = $pdo->prepare("UPDATE stock_entries SET quantity = quantity + ?, supplier = ? WHERE entryId = ?");
                $st->execute([(int)$quantity, $supplier, $existing]);
            } else {
                $st = $pdo->prepare("
                    INSERT INTO stock_entries (entryId, entrepId, siteId, productId, quantity, supplier, userId)
                    VALUES (UUID(), ?, ?, ?, ?, ?, ?)");
                $st->execute([$entrepId, $siteId, $productId, (int)$quantity, $supplier, $userId]);
            }

            echo json_encode(["status" => "success"]);
            break;


        case "updateEntry":
            $entryId   = $data["entryId"] ?? "";
            $productId = $data["productId"] ?? "";
            $supplier  = trim($data["supplier"] ?? "");
            $quantity  = $data["quantity"] ?? "";

            if ($entryId === "" || $productId === "") throw new Exception("entryId ou productId manquant");
            if ($supplier === "") throw new Exception("Fournisseur requis");
            if (!ctype_digit((string)$quantity) || (int)$quantity <= 0) throw new Exception("Quantité invalide");

            $st = $pdo->prepare("
                UPDATE stock_entries SET productId = ?, quantity = ?, supplier = ?
                WHERE entryId = ? AND entrepId = ?");
            $st->execute([$productId, (int)$quantity, $supplier, $entryId, $entrepId]);

            echo json_encode(["status" => "success"]);
            break;

        case "deleteEntry":
            $entryId = $data["entryId"] ?? "";
            if ($entryId === "") throw new Exception("entryId manquant");

            $st = $pdo->prepare("DELETE FROM stock_entries WHERE entryId = ? AND entrepId = ?");
            $st->execute([$entryId, $entrepId]);

            echo json_encode(["status" => "success"]);
            break;


        case "getEntryByProductId":
            $siteId    = $data["siteId"] ?? "";
            $productId = $data["productId"] ?? "";
            if ($siteId === "" || $productId === "") throw new Exception("siteId ou productId manquant");

            $from  = $data["dateFrom"] ?? date("Y-m-d");
            $to    = $data["dateTo"] ?? $from;
            $state = $data["deliveredState"] ?? null;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $sql = "SELECT * FROM stock_entries
                    WHERE entrepId = ? AND siteId = ? AND productId = ?
                    AND DATE(COALESCE(deliveredAt, created_at)) BETWEEN ? AND ?";
            $params = [$entrepId, $siteId, $productId, $from, $to];

            if ($state !== null && $state !== "") {
                $sql .= " AND deliveredState = ?";
                $params[] = (int)$state;
            }

            $st = $pdo->prepare($sql . " ORDER BY COALESCE(deliveredAt, created_at) DESC LIMIT 1");
            $st->execute($params);
            $r = $st->fetch(PDO::FETCH_ASSOC);

            if ($r) {
                $r["quantity"]       = (int)$r["quantity"];
                $r["deliveredState"] = (int)$r["deliveredState"];
            }

            echo json_encode(["status" => "success", "entry" => $r ?: null]);
            break;

        
        case "deliverEntry":
            $entryId = $data["entryId"] ?? "";
            if ($entryId === "") throw new Exception("entryId manquant");

            $st = $pdo->prepare("
                UPDATE stock_entries
                SET deliveredState = 1, deliveredAt = NOW()
                WHERE entryId = ? AND entrepId = ? AND deliveredState = 0");
            $st->execute([$entryId, $entrepId]);

            if ($st->rowCount() === 0) throw new Exception("Entrée introuvable ou déjà livrée");

            echo json_encode(["status" => "success"]);
            break;


        case "undeliverEntry":
            $entryId = $data["entryId"] ?? "";
            if ($entryId === "") throw new Exception("entryId manquant");

            $st = $pdo->prepare("SELECT deliveredState, deliveredAt FROM stock_entries WHERE entryId = ? AND entrepId = ?");
            $st->execute([$entryId, $entrepId]);
            $e = $st->fetch(PDO::FETCH_ASSOC);

            if (!$e) throw new Exception("Entrée introuvable");
            if ((int)$e["deliveredState"] !== 1) throw new Exception("Entrée non livrée");
            if (strtotime($e["deliveredAt"]) < time() - 86400) throw new Exception("Annulation impossible : livraison de plus d'un jour");

            $st = $pdo->prepare("UPDATE stock_entries SET deliveredState = 0, deliveredAt = NULL WHERE entryId = ? AND entrepId = ?");
            $st->execute([$entryId, $entrepId]);

            echo json_encode(["status" => "success"]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}