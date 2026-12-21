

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

        case "createOrders":
            $cmdId = $data["cmdId"] ?? "";
            $items = $data["items"] ?? [];
            if ($cmdId === "" || !is_array($items) || !count($items)) {
                throw new Exception("Commande invalide");
            }

            $pdo->beginTransaction();
            try {
                $st = $pdo->prepare("INSERT INTO orders
                    (orderId, cmdId, userId, entepId, siteId, productId, clientName, quantity, orderDate)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())");

                foreach ($items as $it) {
                    $qty = (int)($it["qty"] ?? 0);
                    if ($qty <= 0 || empty($it["productId"])) throw new Exception("Article invalide");

                    $st->execute([
                        uuid(), 
                        $cmdId,
                        $data["userId"] ?? null,
                        $data["entrepId"] ?? null,
                        $data["siteId"] ?? null,
                        $it["productId"],
                        $data["clientName"] ?? null,
                        $qty
                    ]);
                }
                $pdo->commit();
            } catch (Exception $e) {
                $pdo->rollBack();
                throw $e;
            }

            echo json_encode(["status" => "success", "cmdId" => $cmdId]);
            break;


        case "deliverOrders":
            $cmdId = $data["cmdId"] ?? "";
            $items = $data["items"] ?? [];
            if ($cmdId === "" || !is_array($items) || !count($items)) {
                throw new Exception("Commande invalide");
            }

            $pdo->beginTransaction();
            try {

                $st = $pdo->prepare("SELECT MIN(orderDate) FROM orders WHERE cmdId = ?");
                $st->execute([$cmdId]);
                $orderDate = $st->fetchColumn() ?: date("Y-m-d H:i:s");

                $pdo->prepare("DELETE FROM orders WHERE cmdId = ?")->execute([$cmdId]);

                $insert = $pdo->prepare("INSERT INTO orders
                    (orderId, cmdId, userId, entepId, siteId, productId, clientName, quantity, orderDate, delivredState)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)");

                foreach ($items as $it) {
                    $qty = (int)($it["qty"] ?? 0);
                    $pid = $it["productId"] ?? "";
                    if ($qty <= 0 || $pid === "") throw new Exception("Article invalide");

                    $insert->execute([
                        uuid(), $cmdId,
                        $data["userId"] ?? null, $data["entrepId"] ?? null, $data["siteId"] ?? null,
                        $pid, $data["clientName"] ?? null, $qty, $orderDate
                    ]);
                }
                $pdo->commit();
            } catch (Exception $e) {
                $pdo->rollBack();
                throw $e;
            }

            echo json_encode(["status" => "success", "cmdId" => $cmdId]);
            break;

        
        case "deleteOrders":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");
            $pdo->prepare("DELETE FROM orders WHERE cmdId = ?")->execute([$cmdId]);
            echo json_encode(["status" => "success"]);
            break;


        case "getOrders":
            $entrepId = $data["entrepId"] ?? "";
            $siteId   = $data["siteId"] ?? "";
            if ($entrepId === "" || $siteId === "") throw new Exception("entrepId ou siteId manquant");

            $from = $data["dateFrom"] ?? date("Y-m-d");
            $to   = $data["dateTo"] ?? null;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if ($to !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $last  = $to ?? $from;
            $end   = date("Y-m-d", strtotime($last . " +1 day"));
            $back  = date("Y-m-d", strtotime($from . " -2 day"));
            $carry = $last >= date("Y-m-d") ? 1 : 0;

            $start   = $from . " 00:00:00";
            $endDt   = $end . " 00:00:00";
            $backDt  = $back . " 00:00:00";

            $st = $pdo->prepare("
                SELECT o.cmdId, MAX(o.clientName) AS clientName, MIN(o.orderDate) AS orderDate, MAX(o.state) AS state
                FROM orders o
                WHERE o.entepId = ? AND o.siteId = ?
                AND (
                    (o.orderDate >= ? AND o.orderDate < ?)
                    OR (? = 1 AND o.state <> 'ended' AND o.orderDate >= ? AND o.orderDate < ?)
                    OR o.cmdId IN (
                        SELECT cmdId FROM payments
                        WHERE siteId = ? AND amountPaid > 0 AND paidAt >= ? AND paidAt < ?
                    )
                )
                GROUP BY o.cmdId
                ORDER BY orderDate DESC");
            $st->execute([$entrepId, $siteId, $start, $endDt, $carry, $backDt, $start, $siteId, $start, $endDt]);
            $orders = $st->fetchAll(PDO::FETCH_ASSOC);

            $byCmd = [];
            if ($orders) {
                $ids = array_column($orders, "cmdId");
                $in  = implode(",", array_fill(0, count($ids), "?"));
                $st  = $pdo->prepare("SELECT * FROM payments WHERE cmdId IN ($in) ORDER BY paidAt ASC, created_at ASC");
                $st->execute($ids);
                foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $byCmd[$r["cmdId"]][] = $r;
            }

            foreach ($orders as &$o) {
                $rows   = $byCmd[$o["cmdId"]] ?? [];
                $lines  = array_values(array_filter($rows, fn($r) => (int)($r["amountPaid"] ?? 0) > 0));
                $amount = $rows ? (int)$rows[0]["amount"] : 0;
                $paid   = array_sum(array_map(fn($r) => (int)$r["amountPaid"], $lines));

                $o["amount"]         = $amount;
                $o["amountPaid"]     = $paid;
                $o["paymentState"]   = $amount > 0 && $paid >= $amount ? "paid" : ($paid > 0 ? "partial" : "unpaid");
                $o["paidAt"]         = $lines ? end($lines)["paidAt"] : null;
                $o["paymentMethods"] = array_values(array_unique(array_column($lines, "paymentMethod")));
                $o["payments"]       = $lines;
                $o["carriedOver"] = $o["orderDate"] < $start;
            }
            unset($o);

            echo json_encode(["status" => "success", "orders" => $orders]);
            break;
        

        case "getOrdersCount":
            $entrepId = $data["entrepId"] ?? "";
            $siteId   = $data["siteId"] ?? "";
            if ($entrepId === "" || $siteId === "") throw new Exception("entrepId ou siteId manquant");

            $from = $data["dateFrom"] ?? date("Y-m-d");
            $to   = $data["dateTo"] ?? null;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if ($to !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $end = date("Y-m-d", strtotime(($to ?? $from) . " +1 day"));

            $st = $pdo->prepare("
                SELECT COUNT(DISTINCT cmdId) AS total
                FROM orders
                WHERE entepId = ? AND siteId = ?
                AND orderDate >= ? AND orderDate < ?");
            $st->execute([$entrepId, $siteId, $from . " 00:00:00", $end . " 00:00:00"]);

            echo json_encode(["status" => "success", "total" => (int)$st->fetchColumn()]);
            break;


        case "getOrdersByCmdId":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $st = $pdo->prepare("
                SELECT o.*,
                    p.libelle  AS name,
                    p.image    AS image,
                    p.prixUnit AS price
                FROM orders o
                LEFT JOIN products p ON p.productId = o.productId
                WHERE o.cmdId = ?
                ORDER BY o.orderDate DESC");
            $st->execute([$cmdId]);

            echo json_encode(["status" => "success", "orders" => $st->fetchAll(PDO::FETCH_ASSOC)]);
            break;

        
        case "receiptCmd":
            $cmdId = $data["cmdId"] ?? "";
            if ($cmdId === "") throw new Exception("cmdId manquant");

            $pdo->prepare("UPDATE orders SET state = 'ended', facturedState = 1 WHERE cmdId = ?")
                ->execute([$cmdId]);

            echo json_encode(["status" => "success"]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}