

import { receiptsCategoriesService } from "../services/php-services/receipts-categories.js";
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
}