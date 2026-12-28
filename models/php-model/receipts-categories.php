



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


        case "createCategReceipt":
            $entrepId    = $data["entrepId"] ?? "";
            $siteId      = $data["siteId"] ?? "";
            $categoryId  = $data["categoryId"] ?? "";
            $userId      = $data["userId"] ?? "";
            $receiptDate = $data["receiptDate"] ?? date("Y-m-d");

            if ($entrepId === "" || $siteId === "" || $categoryId === "" || $userId === "") throw new Exception("Paramètres manquants");
            if ($categoryId === "all") throw new Exception("Choisissez une catégorie");
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $receiptDate)) throw new Exception("Date invalide");

            $amounts = [];
            foreach (["cashAmount", "cashedAmount", "depositAmount"] as $key) {
                $value = $data[$key] ?? 0;
                if (!is_numeric($value) || $value < 0) throw new Exception("Montant invalide : $key");
                $amounts[] = (int)$value;
            }

            $st = $pdo->prepare("SELECT receiptId FROM category_receipts WHERE entrepId = ? AND siteId = ? AND categoryId = ? AND receiptDate = ? LIMIT 1");
            $st->execute([$entrepId, $siteId, $categoryId, $receiptDate]);
            $receiptId = $st->fetchColumn();

            if ($receiptId) {
                $st = $pdo->prepare("UPDATE category_receipts SET cashAmount = ?, cashedAmount = ?, depositAmount = ?, userId = ?, updated_at = NOW() WHERE receiptId = ?");
                $st->execute([...$amounts, $userId, $receiptId]);
            } else {
                $receiptId = $pdo->query("SELECT UUID()")->fetchColumn();
                $st = $pdo->prepare("INSERT INTO category_receipts (receiptId, entrepId, siteId, categoryId, receiptDate, cashAmount, cashedAmount, depositAmount, userId, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())");
                $st->execute([$receiptId, $entrepId, $siteId, $categoryId, $receiptDate, ...$amounts, $userId]);
            }

            echo json_encode(["status" => "success", "message" => "Versement enregistré", "receiptId" => $receiptId]);
            break;
            

        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}