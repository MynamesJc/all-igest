
import { User } from "./users.js";
import { Sites } from "./sites.js";
import { entriesService } from "../services/php-services/entries.js";
import { Inventories } from "./inventories.js";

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

    static async getEntryByProductId(productId) {
        const { from, to } = Inventories.range;
        const r = await entriesService.getByProduct({
            ...context(),
            productId,
            from,
            to
        });
        console.log("entry got", r.entry);
        return r.entry ?? null;
    }
}