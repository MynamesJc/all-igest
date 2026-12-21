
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

function activity_range(array $data): array {
    $from = $data["dateFrom"] ?? date("Y-m-d");
    $to   = $data["dateTo"] ?? $from;

    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

    $end = date("Y-m-d", strtotime($to . " +1 day"));
    return [$from . " 00:00:00", $end . " 00:00:00"];
}

function user_activity(PDO $pdo, string $siteId, string $userId, string $start, string $end): array {
    
    $st = $pdo->prepare("SELECT userId, userName, role, userProfile, picture FROM users WHERE userId = ?");
    $st->execute([$userId]);
    $profile = $st->fetch(PDO::FETCH_ASSOC) ?: [
        "userId" => $userId, "userName" => null, "role" => null, "userProfile" => null, "picture" => null
    ];

    $st = $pdo->prepare("
        SELECT COUNT(*) AS ordersCount,
               COALESCE(SUM(p.total), 0) AS sales,
               COALESCE(SUM(p.paid), 0)  AS paid
        FROM (
            SELECT cmdId FROM orders
            WHERE siteId = ? AND userId = ? AND orderDate >= ? AND orderDate < ?
            GROUP BY cmdId
        ) o
        LEFT JOIN (
            SELECT cmdId, MAX(amount) AS total, SUM(amountPaid) AS paid
            FROM payments
            WHERE siteId = ?
            GROUP BY cmdId
        ) p ON p.cmdId = o.cmdId");
    $st->execute([$siteId, $userId, $start, $end, $siteId]);
    $sold = $st->fetch(PDO::FETCH_ASSOC);

    $st = $pdo->prepare("
        SELECT COALESCE(SUM(CASE WHEN p.paymentMethod = 'cash'    THEN p.amountPaid END), 0) AS cash,
            COALESCE(SUM(CASE WHEN p.paymentMethod = 'deposit' THEN p.amountPaid END), 0) AS deposit
        FROM payments p
        JOIN (
            SELECT cmdId, MIN(orderDate) AS od
            FROM orders
            WHERE siteId = ?
            GROUP BY cmdId
        ) o ON o.cmdId = p.cmdId
        WHERE p.siteId = ? AND p.userId = ? AND p.amountPaid > 0
        AND o.od >= ? AND o.od < ?");
    $st->execute([$siteId, $siteId, $userId, $start, $end]);
    $cashed = $st->fetch(PDO::FETCH_ASSOC);

    $sales = (int)$sold["sales"];
    $paid  = (int)$sold["paid"];
    $cash  = (int)$cashed["cash"];
    $dep   = (int)$cashed["deposit"];

    return [
        "userId"      => $profile["userId"],
        "name"        => $profile["userName"],
        "role"        => $profile["role"],
        "level"       => $profile["userProfile"],
        "picture"     => $profile["picture"],
        "ordersCount" => (int)$sold["ordersCount"],
        "sales"       => $sales,
        "paid"        => $paid,
        "unpaid"      => max(0, $sales - $paid),
        "cash"        => $cash,
        "deposit"     => $dep,
        "cashed"      => $cash + $dep
    ];
}

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $siteId = $data["siteId"] ?? "";
    if ($siteId === "") throw new Exception("siteId manquant");

    [$start, $end] = activity_range($data);

    switch ($action) {

        case "getUserActivities":
            $userId = $data["userId"] ?? "";
            if ($userId === "") throw new Exception("userId manquant");

            echo json_encode([
                "status"   => "success",
                "activity" => user_activity($pdo, $siteId, $userId, $start, $end)
            ]);
            break;


        case "getSiteActivities":
            $st = $pdo->prepare("
                SELECT userId FROM orders
                WHERE siteId = ? AND userId IS NOT NULL AND orderDate >= ? AND orderDate < ?
                UNION
                SELECT p.userId
                FROM payments p
                JOIN (
                    SELECT cmdId, MIN(orderDate) AS od
                    FROM orders
                    WHERE siteId = ?
                    GROUP BY cmdId
                ) o ON o.cmdId = p.cmdId
                WHERE p.siteId = ? AND p.userId IS NOT NULL AND p.amountPaid > 0
                AND o.od >= ? AND o.od < ?");
            $st->execute([$siteId, $start, $end, $siteId, $siteId, $start, $end]);
            $userIds = $st->fetchAll(PDO::FETCH_COLUMN);

            $activities = [];
            $totals = ["ordersCount" => 0, "sales" => 0, "paid" => 0, "unpaid" => 0, "cash" => 0, "deposit" => 0, "cashed" => 0];

            foreach ($userIds as $uid) {
                $a = user_activity($pdo, $siteId, $uid, $start, $end);
                $activities[] = $a;
                foreach ($totals as $k => $v) $totals[$k] += $a[$k];
            }

            usort($activities, fn($a, $b) => $b["sales"] <=> $a["sales"]);

            echo json_encode([
                "status"     => "success",
                "activities" => $activities,
                "totals"     => $totals
            ]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}