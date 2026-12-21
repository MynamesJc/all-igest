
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

const HISTORIQUE_TYPES = ["commande", "evenement", "regularisation", "stock", "caisse"];

function historique_date(?string $value, string $label): string {
    $d = substr((string)$value, 0, 10);
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d)) throw new Exception("$label invalide");
    return $d;
}

function fetch_historique(PDO $pdo, string $siteId, ?string $userId, string $from, string $to, ?string $type): array {
    $sql = "
        SELECT h.historiqueId, h.userId, h.type, h.businessDate, h.object, h.created_at,
               u.userName, u.role, u.userProfile, u.picture
        FROM historiques h
        LEFT JOIN users u ON u.userId = h.userId
        WHERE h.siteId = ? AND h.businessDate BETWEEN ? AND ?";
    $params = [$siteId, $from, $to];

    if ($userId) {
        $sql .= " AND h.userId = ?";
        $params[] = $userId;
    }
    if ($type) {
        if (!in_array($type, HISTORIQUE_TYPES, true)) throw new Exception("Type invalide");
        $sql .= " AND h.type = ?";
        $params[] = $type;
    }

    $st = $pdo->prepare($sql . " ORDER BY h.businessDate DESC, h.created_at DESC LIMIT 500");
    $st->execute($params);
    return $st->fetchAll(PDO::FETCH_ASSOC);
}

try {
    $pdo = new PDO("mysql:host=$host;dbname=$db;charset=utf8mb4", $user, $pass);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

    $siteId = $data["siteId"] ?? "";
    if ($siteId === "") throw new Exception("siteId manquant");

    switch ($action) {

        case "createHistorique":
            $entrepId = $data["entrepId"] ?? "";
            $type     = $data["type"] ?? "";
            $object   = trim($data["object"] ?? "");

            if ($entrepId === "") throw new Exception("entrepId manquant");
            if (!in_array($type, HISTORIQUE_TYPES, true)) throw new Exception("Type invalide");
            if ($object === "") throw new Exception("Texte manquant");

            $businessDate = historique_date($data["businessDate"] ?? "", "Date");

            $pdo->prepare("
                INSERT INTO historiques (historiqueId, entrepId, siteId, userId, type, businessDate, object)
                VALUES (UUID(), ?, ?, ?, ?, ?, ?)")
                ->execute([$entrepId, $siteId, $data["userId"] ?? null, $type, $businessDate, mb_substr($object, 0, 500)]);

            echo json_encode(["status" => "success"]);
            break;


        case "getSiteHistorique":
            $from = historique_date($data["dateFrom"] ?? date("Y-m-d"), "Date de début");
            $to   = historique_date($data["dateTo"] ?? $from, "Date de fin");

            echo json_encode([
                "status"      => "success",
                "historiques" => fetch_historique($pdo, $siteId, null, $from, $to, $data["type"] ?? null)
            ]);
            break;


        case "getUserHistorique":
            $userId = $data["userId"] ?? "";
            if ($userId === "") throw new Exception("userId manquant");

            $from = historique_date($data["dateFrom"] ?? date("Y-m-d"), "Date de début");
            $to   = historique_date($data["dateTo"] ?? $from, "Date de fin");

            echo json_encode([
                "status"      => "success",
                "historiques" => fetch_historique($pdo, $siteId, $userId, $from, $to, $data["type"] ?? null)
            ]);
            break;


        default:
            throw new Exception("Action inconnue");
    }

} catch (Exception $e) {
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => $e->getMessage()]);
}