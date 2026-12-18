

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

            $end = date("Y-m-d", strtotime(($to ?? $from) . " +1 day"));

            $st = $pdo->prepare("
                SELECT DISTINCT
                    o.cmdId,
                    o.clientName,
                    o.orderDate,
                    o.state,
                    p.*
                FROM orders o
                LEFT JOIN payments p ON p.cmdId = o.cmdId
                WHERE o.entepId = ? AND o.siteId = ?
                AND o.orderDate >= ? AND o.orderDate < ?
                ORDER BY o.orderDate DESC");
            $st->execute([$entrepId, $siteId, $from . " 00:00:00", $end . " 00:00:00"]);

            echo json_encode(["status" => "success", "orders" => $st->fetchAll(PDO::FETCH_ASSOC)]);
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