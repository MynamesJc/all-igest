

import { receiptsCategoriesService } from "../services/php-services/receipts-categories.js";
import { AppDate } from "./app-date.js";
import { Sites } from "./sites.js";

export class ReceiptsCategories {

    static get siteId() {
        return Sites.selectedSiteId;
    }

    static async getReceipts(categoryId, dateFrom, dateTo) {
        const empty = { cash: 0, deposit: 0 };
        if (!categoryId) return empty;

        const r = await receiptsCategoriesService.getCategoryReceipts(ReceiptsCategories.siteId, categoryId, dateFrom, dateTo);
        if (r.status !== "success") return empty;

        return { cash: r.cash, deposit: r.deposit };
    }

    static async createReceipt(categoryId, cashAmount, cashedAmount, depositAmount) {
        const payload = {
            entrepId: User.company?.entrepId,
            siteId: Sites.selectedSiteId,
            userId: User.userConnected?.userId,
            categoryId,
            receiptDate: AppDate.from,
            cashAmount,
            cashedAmount,
            depositAmount
        };

        if (!payload.entrepId || !payload.siteId || !payload.userId || !payload.receiptDate || !categoryId || categoryId === "all") {
            return { status: "error", message: "Paramètres manquants" };
        }

        const r = await receiptsCategoriesService.createCategReceipt(payload);

        if (r.status !== "success") {
            console.error("[createReceipt]", r.message);
            return { status: "error", message: r.message || "Enregistrement impossible" };
        }

        return r;
    }
}