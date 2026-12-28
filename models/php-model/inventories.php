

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

      case "getStockInventory":
        $entrepId   = $data["entrepId"] ?? "";
        $siteId     = $data["siteId"] ?? "";
        $categoryId = $data["categoryId"] ?? "";
        if ($entrepId === "" || $siteId === "") throw new Exception("entrepId ou siteId manquant");

        $from = $data["dateFrom"] ?? date("Y-m-d");
        $to   = $data["dateTo"] ?? $from;

        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

        $end = date("Y-m-d", strtotime($to . " +1 day"));

        $sql    = "SELECT productId, libelle, image, prixUnit FROM products WHERE entrepId = ?";
        $params = [$entrepId];
        if ($categoryId !== "all") {
            $sql .= " AND categoryId = ?";
            $params[] = $categoryId;
        }
        $st = $pdo->prepare($sql . " ORDER BY created_at ASC");
        $st->execute($params);
        $products = $st->fetchAll(PDO::FETCH_ASSOC);

        if (!$products) {
            echo json_encode(["status" => "success", "inventory" => []]);
            break;
        }

        $st = $pdo->prepare("
            SELECT i.productId, i.inventoryDate, COALESCE(i.verifiedStock, i.finalStock) AS stock
            FROM stock_inventories i
            JOIN (
                SELECT productId, MAX(inventoryDate) AS d
                FROM stock_inventories
                WHERE siteId = ? AND closedState = 1 AND inventoryDate < ?
                GROUP BY productId
            ) m ON m.productId = i.productId AND m.d = i.inventoryDate
            WHERE i.siteId = ? AND i.closedState = 1");
        $st->execute([$siteId, $from, $siteId]);
        $base = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $base[$r["productId"]] = $r;

        $start = "1970-01-01";
        if (count($base) === count($products)) $start = min(array_column($base, "inventoryDate"));

        $st = $pdo->prepare("
            SELECT productId, DATE(COALESCE(deliveredAt, created_at)) AS d, SUM(quantity) AS q
            FROM stock_entries
            WHERE siteId = ? AND deliveredState = 1
            AND COALESCE(deliveredAt, created_at) >= ? AND COALESCE(deliveredAt, created_at) < ?
            GROUP BY productId, DATE(COALESCE(deliveredAt, created_at))");
        $st->execute([$siteId, $start . " 00:00:00", $from . " 00:00:00"]);
        $movedIn = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $movedIn[$r["productId"]][$r["d"]] = (int)$r["q"];

        $st = $pdo->prepare("
            SELECT productId, DATE(orderDate) AS d, SUM(quantity) AS q
            FROM orders
            WHERE siteId = ? AND delivredState = 1 AND orderDate >= ? AND orderDate < ?
            GROUP BY productId, DATE(orderDate)");
        $st->execute([$siteId, $start . " 00:00:00", $from . " 00:00:00"]);
        $movedOut = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $movedOut[$r["productId"]][$r["d"]] = (int)$r["q"];

        $st = $pdo->prepare("
            SELECT productId, DATE(created_at) AS d, nature, SUM(nombre) AS q
            FROM events
            WHERE siteId = ? AND type = 'evenement' AND created_at >= ? AND created_at < ?
            GROUP BY productId, DATE(created_at), nature");
        $st->execute([$siteId, $start . " 00:00:00", $from . " 00:00:00"]);
        $evBefore = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $evBefore[$r["productId"]][] = $r;

        $st = $pdo->prepare("
            SELECT productId,
                SUM(quantity) AS entries,
                SUM(CASE WHEN deliveredState = 1 THEN quantity ELSE 0 END) AS delivered,
                SUM(CASE WHEN deliveredState = 0 THEN 1 ELSE 0 END) AS pending
            FROM stock_entries
            WHERE siteId = ?
            AND COALESCE(deliveredAt, created_at) >= ? AND COALESCE(deliveredAt, created_at) < ?
            GROUP BY productId");
        $st->execute([$siteId, $from . " 00:00:00", $end . " 00:00:00"]);
        $entries = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $entries[$r["productId"]] = $r;

        $st = $pdo->prepare("
            SELECT productId, SUM(quantity) AS q
            FROM orders
            WHERE siteId = ? AND delivredState = 1 AND orderDate >= ? AND orderDate < ?
            GROUP BY productId");
        $st->execute([$siteId, $from . " 00:00:00", $end . " 00:00:00"]);
        $sales = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $sales[$r["productId"]] = (int)$r["q"];

        $st = $pdo->prepare("
            SELECT productId,
                SUM(CASE WHEN nature = 'entrant' THEN nombre ELSE 0 END) AS evIn,
                SUM(CASE WHEN nature = 'sortant' THEN nombre ELSE 0 END) AS evOut
            FROM events
            WHERE siteId = ? AND type = 'evenement' AND created_at >= ? AND created_at < ?
            GROUP BY productId");
        $st->execute([$siteId, $from . " 00:00:00", $end . " 00:00:00"]);
        $ev = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $ev[$r["productId"]] = $r;

        $st = $pdo->prepare("
            SELECT productId, verifiedStock, closedState
            FROM stock_inventories
            WHERE siteId = ? AND inventoryDate = ?");
        $st->execute([$siteId, $to]);
        $photos = [];
        foreach ($st->fetchAll(PDO::FETCH_ASSOC) as $r) $photos[$r["productId"]] = $r;

        $st = $pdo->prepare("
            SELECT productId, SUM(verifiedInterval)
            FROM stock_inventories
            WHERE siteId = ? AND closedState = 1 AND inventoryDate BETWEEN ? AND ?
            GROUP BY productId");
        $st->execute([$siteId, $from, $to]);
        $intervals = $st->fetchAll(PDO::FETCH_KEY_PAIR);


        $st = $pdo->prepare("
            SELECT productId, unitPrice
            FROM stock_inventories
            WHERE siteId = ? AND closedState = 1 AND inventoryDate BETWEEN ? AND ?
            ORDER BY inventoryDate ASC");
        $st->execute([$siteId, $from, $to]);
        $prices = $st->fetchAll(PDO::FETCH_KEY_PAIR);

        $inventory = [];
        foreach ($products as $p) {
            $id       = $p["productId"];
            $baseDate = $base[$id]["inventoryDate"] ?? null;
            $initial  = (int)($base[$id]["stock"] ?? 0);

            foreach ($movedIn[$id] ?? [] as $day => $q)  if ($baseDate === null || $day > $baseDate) $initial += $q;
            foreach ($movedOut[$id] ?? [] as $day => $q) if ($baseDate === null || $day > $baseDate) $initial -= $q;
            foreach ($evBefore[$id] ?? [] as $r) {
                if ($baseDate !== null && $r["d"] <= $baseDate) continue;
                $initial += $r["nature"] === "entrant" ? (int)$r["q"] : -(int)$r["q"];
            }

            $evIn      = (int)($ev[$id]["evIn"] ?? 0);
            $evOut     = (int)($ev[$id]["evOut"] ?? 0);
            $in        = (int)($entries[$id]["entries"] ?? 0);
            $delivered = (int)($entries[$id]["delivered"] ?? 0);
            $pending   = (int)($entries[$id]["pending"] ?? 0);
            $sold      = $sales[$id] ?? 0;

            $netSales    = $sold + $evOut;
            $stockBefore = $initial + $delivered - $netSales;

            if ($evIn > 0) {
                if ($stockBefore <= 0) {
                    $in        += $evIn;
                    $delivered += $evIn;
                } else {
                    $netSales = max(0, $netSales - $evIn);
                }
            }

            $total = $initial + $delivered;
            $price = (int)($prices[$id] ?? $p["prixUnit"]);

            $inventory[] = [
                "productId"       => $id,
                "libelle"         => $p["libelle"],
                "image"           => $p["image"],
                "initialStock"    => $initial,
                "entries"         => $in,
                "entryState"      => $pending > 0 ? "pending" : ($in > 0 ? "delivered" : "none"),
                "totalStock"      => $total,
                "sales"           => $netSales,
                "finalStock"      => $total - $netSales,
                "prixUnit"        => $price,
                "amount"          => $netSales * $price,
                "soldAmount"      => $sold * $price,
                "verifiedStock"   => isset($photos[$id]["verifiedStock"]) ? (int)$photos[$id]["verifiedStock"] : null,
                "closed"          => ($photos[$id]["closedState"] ?? 0) == 1,
                "verifiedInterval" => (int)($intervals[$id] ?? 0),
            ];
        }

        echo json_encode(["status" => "success", "inventory" => $inventory]);
        break;

        
        case "getInventoryPayments":
            $siteId = $data["siteId"] ?? "";
            if ($siteId === "") throw new Exception("siteId manquant");

            $from = $data["dateFrom"] ?? date("Y-m-d");
            $to   = $data["dateTo"] ?? $from;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $start = $from . " 00:00:00";
            $end   = date("Y-m-d", strtotime($to . " +1 day")) . " 00:00:00";

            $st = $pdo->prepare("
                SELECT
                    COALESCE(SUM(CASE WHEN paymentMethod = 'cash'    THEN amountPaid END), 0) AS cash,
                    COALESCE(SUM(CASE WHEN paymentMethod = 'deposit' THEN amountPaid END), 0) AS deposit
                FROM payments
                WHERE siteId = ? AND orderDate >= ? AND orderDate < ?");
            $st->execute([$siteId, $start, $end]);
            $r = $st->fetch(PDO::FETCH_ASSOC);

            $st = $pdo->prepare("
                SELECT COALESCE(SUM(t.total), 0)
                FROM (
                    SELECT cmdId, MAX(amount) AS total
                    FROM payments
                    WHERE siteId = ? AND orderDate >= ? AND orderDate < ?
                    GROUP BY cmdId
                ) t");
            $st->execute([$siteId, $start, $end]);

            echo json_encode([
                "status"  => "success",
                "amount"  => (float)$st->fetchColumn(),
                "cash"    => (float)$r["cash"],
                "deposit" => (float)$r["deposit"]
            ]);
            break;


        case "saveInventory":
            $entrepId      = $data["entrepId"] ?? "";
            $siteId        = $data["siteId"] ?? "";
            $userId        = $data["userId"] ?? "";
            $inventoryDate = $data["inventoryDate"] ?? "";
            $inventory     = $data["inventory"] ?? [];

            if ($entrepId === "" || $siteId === "" || $userId === "") throw new Exception("Paramètres manquants");
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $inventoryDate)) throw new Exception("Date invalide");
            if (!is_array($inventory) || !$inventory) throw new Exception("Inventaire vide");

            $find = $pdo->prepare("SELECT inventoryId, closedState FROM stock_inventories WHERE entrepId = ? AND siteId = ? AND productId = ? AND inventoryDate = ? LIMIT 1");

            $update = $pdo->prepare("UPDATE stock_inventories SET initialStock = ?, entries = ?, sales = ?, finalStock = ?, verifiedStock = ?, unitPrice = ?, verifiedInterval = ?, userId = ? WHERE inventoryId = ?");

            $insert = $pdo->prepare("INSERT INTO stock_inventories (inventoryId, entrepId, siteId, productId, inventoryDate, initialStock, entries, sales, finalStock, verifiedStock, unitPrice, verifiedInterval, userId) VALUES (UUID(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");

            $saved   = 0;
            $skipped = 0;

            $pdo->beginTransaction();

            foreach ($inventory as $item) {
                $productId = $item["productId"] ?? "";
                if ($productId === "") throw new Exception("productId manquant");

                $verified = $item["verifiedStock"] ?? null;

                $values = [
                    (int)($item["initialStock"] ?? 0),
                    (int)($item["entries"] ?? 0),
                    (int)($item["sales"] ?? 0),
                    (int)($item["finalStock"] ?? 0),
                    $verified === null || $verified === "" ? null : (int)$verified,
                    (int)($item["prixUnit"] ?? 0),
                    (int)($item["verifiedInterval"] ?? 0),
                    $userId
                ];

                $find->execute([$entrepId, $siteId, $productId, $inventoryDate]);
                $row = $find->fetch(PDO::FETCH_ASSOC);

                if ($row && $row["closedState"] == 1) {
                    $skipped++;
                    continue;
                }

                if ($row) {
                    $update->execute([...$values, $row["inventoryId"]]);
                } else {
                    $insert->execute([$entrepId, $siteId, $productId, $inventoryDate, ...$values]);
                }

                $saved++;
            }

            $pdo->commit();

            echo json_encode(["status" => "success", "message" => "Inventaire enregistré", "saved" => $saved, "skipped" => $skipped]);
            break;


        case "closeInventory":
            $entrepId      = $data["entrepId"] ?? "";
            $siteId        = $data["siteId"] ?? "";
            $userId        = $data["userId"] ?? "";
            $inventoryDate = $data["inventoryDate"] ?? "";
            $productIds    = array_values($data["productIds"] ?? []);

            if ($entrepId === "" || $siteId === "" || $userId === "" || !$productIds) throw new Exception("Paramètres manquants");
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $inventoryDate)) throw new Exception("Date invalide");

            $marks = implode(",", array_fill(0, count($productIds), "?"));
            $st = $pdo->prepare("UPDATE stock_inventories SET closedState = 1, userId = ? WHERE entrepId = ? AND siteId = ? AND inventoryDate = ? AND productId IN ($marks)");
            $st->execute([$userId, $entrepId, $siteId, $inventoryDate, ...$productIds]);

            echo json_encode(["status" => "success", "message" => "Inventaire clôturé"]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}