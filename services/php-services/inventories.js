
import { INVENTORIES_API } from "./root.js";

async function call(body) {
    try {
        const res  = await fetch(INVENTORIES_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[inventories:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const inventoriesService = {
    getStockInventory : (entrepId, siteId, categoryId, dateFrom, dateTo) => call({
        action: "getStockInventory",
        entrepId,
        siteId,
        categoryId,
        dateFrom,
        dateTo
    }),

    getInventoryPayments : (siteId, dateFrom, dateTo) => call({
        action: "getInventoryPayments",
        siteId,
        dateFrom,
        dateTo
    }),

    saveInventory : (payload) => call({ ...payload, action: "saveInventory" }),
    
    closeInventory : (payload) => call({ ...payload, action: "closeInventory" }),
};