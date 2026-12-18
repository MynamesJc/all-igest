

const RECEIPTS_CATEGORIES_API =  "/all-Igest/models/php-model/receipts-categories.php";

async function call(body) {
    try {
        const res  = await fetch(RECEIPTS_CATEGORIES_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[receipts_categories:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const receiptsCategoriesService = {
    getCategoryReceipts : (siteId, categoryId, dateFrom, dateTo) => call({
        action: "getCategoryReceipts",
        siteId,
        categoryId,
        dateFrom,
        dateTo
    }),
};