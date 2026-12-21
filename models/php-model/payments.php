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

function payment_range(array $data): array {
    $from = $data["dateFrom"] ?? date("Y-m-d");
    $to   = $data["dateTo"] ?? null;

    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
    if ($to !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

    $end = date("Y-m-d", strtotime(($to ?? $from) . " +1 day"));
    return [$from . " 00:00:00", $end . " 00:00:00"];
}

function payment_state(int $paid, int $total): string {
    if ($paid <= 0) return "unpaid";
    return $paid >= $total ? "paid" : "partial";
}

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    switch ($action) {

        case "createPayment":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $amount = max(0, (int)($data["amount"] ?? 0));

            $st = $pdo->prepare("SELECT MIN(orderDate) FROM orders WHERE cmdId = ?");
            $st->execute([$cmdId]);
            $orderDate = $st->fetchColumn() ?: date("Y-m-d H:i:s");

            $pdo->prepare("
                INSERT INTO payments (paymentId, cmdId, orderDate, amount, userId, siteId)
                VALUES (?, ?, ?, ?, ?, ?)")
                ->execute([uuid(), $cmdId, $orderDate, $amount, $data["userId"] ?? null, $data["siteId"] ?? null]);

            echo json_encode(["status" => "success", "message" => "success"]);
            break;


        case "modifyPayment":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $amount = max(0, (int)($data["amount"] ?? 0));

            $st = $pdo->prepare("SELECT COALESCE(SUM(amountPaid), 0) FROM payments WHERE cmdId = ?");
            $st->execute([$cmdId]);
            $paid = (int)$st->fetchColumn();

            if ($amount < $paid) throw new Exception("Le montant ne peut pas être inférieur à l'encaissé ($paid XOF)");

            $pdo->prepare("UPDATE payments SET amount = ?, paymentState = ? WHERE cmdId = ?")
                ->execute([$amount, payment_state($paid, $amount), $cmdId]);

            echo json_encode(["status" => "success", "message" => "Paiement modifié"]);
            break;


        case "receiptCmd":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $add    = (int)($data["amountPaid"] ?? 0);
            $method = $data["paymentMethod"] ?? "cash";
            $note   = $data["note"] ?? null;

            if ($add <= 0) throw new Exception("Montant invalide");
            if (!in_array($method, ["cash", "deposit"], true)) throw new Exception("Méthode de paiement invalide");

            $pdo->beginTransaction();
            try {
                $st = $pdo->prepare("SELECT * FROM payments WHERE cmdId = ? ORDER BY created_at ASC FOR UPDATE");
                $st->execute([$cmdId]);
                $rows = $st->fetchAll(PDO::FETCH_ASSOC);
                if (!$rows) throw new Exception("Paiement introuvable");

                $first = $rows[0];
                $total = (int)$first["amount"];
                $paid  = array_sum(array_map(fn($r) => (int)($r["amountPaid"] ?? 0), $rows));
                $rest  = $total - $paid;

                if ($rest <= 0) throw new Exception("Commande déjà soldée");
                if ($add > $rest) throw new Exception("Montant supérieur au reste à payer ($rest XOF)");

                $state = payment_state($paid + $add, $total);

                $pdo->prepare("
                    INSERT INTO payments (paymentId, cmdId, orderDate, siteId, userId, amount, amountPaid, paymentState, paymentMethod, note, paidAt)
                    VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())")
                    ->execute([
                        $cmdId,
                        $first["orderDate"],
                        $first["siteId"],
                        $data["userId"] ?? $first["userId"],
                        $total,
                        $add,
                        $state,
                        $method,
                        $note
                    ]);

                $pdo->prepare("UPDATE payments SET paymentState = ? WHERE cmdId = ?")->execute([$state, $cmdId]);

                $pdo->commit();
            } catch (Exception $e) {
                $pdo->rollBack();
                throw $e;
            }

            $st = $pdo->prepare("SELECT * FROM payments WHERE cmdId = ? ORDER BY created_at ASC");
            $st->execute([$cmdId]);

            echo json_encode(["status" => "success", "payments" => $st->fetchAll(PDO::FETCH_ASSOC)]);
            break;


        case "getRestToPay":
            $siteId = $data["siteId"] ?? "";
            if ($siteId === "") throw new Exception("siteId manquant");

            [$start, $end] = payment_range($data);

            $st = $pdo->prepare("
                SELECT COALESCE(SUM(t.rest), 0)
                FROM (
                    SELECT cmdId, MAX(amount) - COALESCE(SUM(amountPaid), 0) AS rest
                    FROM payments
                    WHERE siteId = ? AND orderDate >= ? AND orderDate < ?
                    GROUP BY cmdId
                    HAVING rest > 0
                ) t");
            $st->execute([$siteId, $start, $end]);

            echo json_encode(["status" => "success", "restToPay" => (float)$st->fetchColumn()]);
            break;


        case "getCashedAmount":
            $siteId = $data["siteId"] ?? "";
            if ($siteId === "") throw new Exception("siteId manquant");

            [$start, $end] = payment_range($data);

            $st = $pdo->prepare("
                SELECT COALESCE(SUM(amountPaid), 0)
                FROM payments
                WHERE siteId = ? AND orderDate >= ? AND orderDate < ?");
            $st->execute([$siteId, $start, $end]);

            echo json_encode(["status" => "success", "cashed" => (float)$st->fetchColumn()]);
            break;


        case "getCashierCashed":
            $siteId = $data["siteId"] ?? "";
            $userId = $data["userId"] ?? "";
            if ($siteId === "" || $userId === "") throw new Exception("siteId ou userId manquant");

            [$start, $end] = payment_range($data);

            $st = $pdo->prepare("
                SELECT COALESCE(SUM(amountPaid), 0)
                FROM payments
                WHERE siteId = ? AND userId = ? AND orderDate >= ? AND orderDate < ?");
            $st->execute([$siteId, $userId, $start, $end]);

            echo json_encode(["status" => "success", "userCashed" => (float)$st->fetchColumn()]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}