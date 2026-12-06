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

            $paid   = max(0, (int)($data["amountPaid"] ?? 0));
            $method = $data["paymentMethod"] ?? "cash";
            $state  = $data["paymentState"] ?? "paid";

            $pdo->prepare("UPDATE payments
                        SET amountPaid = ?, paymentState = ?, paymentMethod = ?, note = ?, paidAt = NOW()
                        WHERE cmdId = ?")
                ->execute([$paid, $state, $method, $data["note"] ?? null, $cmdId]);

            $st = $pdo->prepare("SELECT * FROM payments WHERE cmdId = ?");
            $st->execute([$cmdId]);

            echo json_encode(["status" => "success", "payment" => $st->fetch(PDO::FETCH_ASSOC)]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}