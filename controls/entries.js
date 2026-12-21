
import { User } from "./users.js";
import { Sites } from "./sites.js";
import { entriesService } from "../services/php-services/entries.js";
import { Inventories } from "./inventories.js";
import { AppDate } from "./app-date.js";

const context = () => ({
    userId:   User.userConnected?.userId,
    siteId:   Sites.selectedSiteId,
    entrepId: User.company?.entrepId
});

export class Entry {

    static async createEntry(entry) {
        return entriesService.create({ ...context(), ...entry });
    }

    static async updatedEntry(entry) {
        return entriesService.update({ ...context(), ...entry });
    }

    static async deleteEntry(entryId) {
        return entriesService.remove({ ...context(), entryId });
    }

    static async getEntryByProductId(productId, from = AppDate.from, to = AppDate.to, deliveredState = null) {
        const r = await entriesService.getByProduct({
            ...context(),
            productId,
            dateFrom: from,
            dateTo: to,
            deliveredState
        });
        return r.entry ?? null;
    }

    static async deliver(entryId) {
        return entriesService.deliver({ ...context(), entryId });
    }

    static async undeliver(entryId) {
        return entriesService.undeliver({ ...context(), entryId });
    }

}