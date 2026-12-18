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

    switch ($action) {

        case "createPayment":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $amount     = max(0, (int)($data["amount"] ?? 0));

            $pdo->prepare("INSERT INTO payments
                (paymentId, cmdId, amount, userId, siteId)
                VALUES (?, ?, ?, ?, ?)")
                ->execute([
                    uuid(),
                    $cmdId,
                    $amount,
                    $data["userId"] ?? null, 
                    $data["siteId"] ?? null, 
                ]);

            echo json_encode([
                "status"       => "success",
                "message" => "success"
            ]);
            break;

        case "modifyPayment":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $amount = max(0, (int)($data["amount"] ?? 0));

            $pdo->prepare("UPDATE payments SET amount = ? WHERE cmdId = ?")
                ->execute([$amount, $cmdId]);

            echo json_encode(["status" => "success", "message" => "Paiement modifié"]);
            break;

        
        case "receiptCmd":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $add    = max(0, (int)($data["amountPaid"] ?? 0));
            $method = $data["paymentMethod"] ?? "cash";

            $st = $pdo->prepare("SELECT amount, amountPaid FROM payments WHERE cmdId = ?");
            $st->execute([$cmdId]);
            $cur = $st->fetch(PDO::FETCH_ASSOC);
            if (!$cur) throw new Exception("Paiement introuvable");

            $total   = (int)$cur["amount"];
            $newPaid = min($total, (int)($cur["amountPaid"] ?? 0) + $add);
            $state   = $newPaid >= $total ? "paid" : ($newPaid > 0 ? "partial" : "unpaid");

            $pdo->prepare("UPDATE payments
                        SET amountPaid = ?, paymentState = ?, paymentMethod = ?, note = ?, paidAt = NOW()
                        WHERE cmdId = ?")
                ->execute([$newPaid, $state, $method, $data["note"] ?? null, $cmdId]);

            $st = $pdo->prepare("SELECT * FROM payments WHERE cmdId = ?");
            $st->execute([$cmdId]);

            echo json_encode(["status" => "success", "payment" => $st->fetch(PDO::FETCH_ASSOC)]);
            break;

        case "getRestToPay":
            $siteId = $data["siteId"] ?? "";
            if ($siteId === "") throw new Exception("siteId manquant");

            $from = $data["dateFrom"] ?? date("Y-m-d");
            $to   = $data["dateTo"] ?? null;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if ($to !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $end = date("Y-m-d", strtotime(($to ?? $from) . " +1 day"));

            $st = $pdo->prepare("
                SELECT COALESCE(SUM(amount - COALESCE(amountPaid, 0)), 0) AS restToPay
                FROM payments
                WHERE siteId = ?
                AND created_at >= ? AND created_at < ?
                AND paymentState IN ('partial', 'unpaid')");
            $st->execute([$siteId, $from . " 00:00:00", $end . " 00:00:00"]);

            echo json_encode(["status" => "success", "restToPay" => (float)$st->fetchColumn()]);
            break;

        case "getCashedAmount":
            $siteId = $data["siteId"] ?? "";
            if ($siteId === "") throw new Exception("siteId manquant");

            $from = $data["dateFrom"] ?? date("Y-m-d");
            $to   = $data["dateTo"] ?? null;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if ($to !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $end = date("Y-m-d", strtotime(($to ?? $from) . " +1 day"));

            $st = $pdo->prepare("
                SELECT COALESCE(SUM(amountPaid), 0) AS cashed
                FROM payments
                WHERE siteId = ?
                AND created_at >= ? AND created_at < ?
                AND paymentState IN ('partial', 'paid')");
            $st->execute([$siteId, $from . " 00:00:00", $end . " 00:00:00"]);

            echo json_encode(["status" => "success", "cashed" => (float)$st->fetchColumn()]);
            break;

        
        case "getCashierCashed":
            $siteId = $data["siteId"] ?? "";
            $userId = $data["userId"] ?? "";
            if ($siteId === "" || $userId === "") throw new Exception("siteId ou userId manquant");

            $from = $data["dateFrom"] ?? date("Y-m-d");
            $to   = $data["dateTo"] ?? null;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if ($to !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $end = date("Y-m-d", strtotime(($to ?? $from) . " +1 day"));

            $st = $pdo->prepare("
                SELECT COALESCE(SUM(amountPaid), 0) AS cashed
                FROM payments
                WHERE siteId = ? AND userId = ?
                AND created_at >= ? AND created_at < ?
                AND paymentState IN ('partial', 'paid')");
            $st->execute([$siteId, $userId, $from . " 00:00:00", $end . " 00:00:00"]);

            echo json_encode(["status" => "success", "userCashed" => (float)$st->fetchColumn()]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}