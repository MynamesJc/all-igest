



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

        case "getCategoryReceipts":
            $siteId     = $data["siteId"] ?? "";
            $categoryId = $data["categoryId"] ?? "";
            if ($siteId === "" || $categoryId === "") throw new Exception("siteId ou categoryId manquant");

            $from = $data["dateFrom"] ?? date("Y-m-d");
            $to   = $data["dateTo"] ?? $from;

            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) throw new Exception("Date de début invalide");
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) throw new Exception("Date de fin invalide");

            $sql = "
                SELECT COALESCE(SUM(cashAmount), 0) AS cash, COALESCE(SUM(depositAmount), 0) AS deposit
                FROM category_receipts
                WHERE siteId = ?
                AND receiptDate BETWEEN ? AND ?";
            $params = [$siteId, $from, $to];

            if ($categoryId !== "all") {
                $sql .= " AND categoryId = ?";
                $params[] = $categoryId;
            }

            $st = $pdo->prepare($sql);
            $st->execute($params);
            $r = $st->fetch(PDO::FETCH_ASSOC);

            echo json_encode(["status" => "success", "cash" => (int)$r["cash"], "deposit" => (int)$r["deposit"]]);
            break;

        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}