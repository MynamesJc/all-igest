
import { AppDate } from "./app-date.js";
import { LocalStorage } from "./localstorage.js";
import { Sites } from "./sites.js";
import { User } from "./users.js";
import { historiqueService } from "../services/php-services/historiques.js";

const xof = (n) => `${Math.round(Number(n) || 0).toLocaleString("fr-FR")} XOF`;
const day = (d) => String(d).slice(8, 10) + "/" + String(d).slice(5, 7);

export class Historique {

    static types = ["commande", "evenement", "regularisation", "stock", "caisse"];

    static who(u = User.userConnected) {
        if (!u?.userName) return "Utilisateur";
        return u.role ? `${u.userName} (${u.role})` : u.userName;
    }

    static text = {
        commande: ({ cmdId, client, agent, total, paid }) =>
            `Commande ${cmdId} · ${client || "Client anonyme"} · Agent ${agent} · Total ${xof(total)} · Encaissé ${xof(paid)} · Non encaissé ${xof(Math.max(0, total - paid))}`,

        evenement: ({ type, nature, nombre, motif, cashier, amount }) =>
            [
                type === "evenement" ? `Événement ${nature === "entrant" ? "entrant" : "sortant"}` : "Dépense",
                nombre > 0 ? nombre : null,
                motif || null,
                `Caissier ${cashier}`,
                xof(amount)
            ].filter(Boolean).join(" · "),

        regularisation: ({ orderDate, cmdId, paid, rest, total }) =>
            `Régularisation du ${day(orderDate)} · CMD ${cmdId} · ${xof(paid)} payé / ${xof(rest)} restant sur ${xof(total)}`,

        stock: ({ label, product, qty }) => `${label} · ${product} · ${qty}`,

        caisse: ({ sales, cashed, deposit, events, gap, status }) =>
            `Vente ${xof(sales)} · Encaissé ${xof(cashed)} · Dépôt ${xof(deposit)} · Dépenses & événements ${xof(events)} · Écart ${xof(gap)} · Inventaire ${status}`
    };

    static async createHistorique(userId = User.userConnected?.userId, businessDate = AppDate.iso, type, object) {
        if (!Historique.types.includes(type)) return { status: "error", message: "Type invalide" };
        if (!object) return { status: "error", message: "Texte manquant" };

        return historiqueService.create({
            entrepId: LocalStorage.company?.entrepId,
            siteId:   Sites.selectedSiteId,
            userId,
            businessDate: String(businessDate).slice(0, 10),
            type,
            object
        });
    }

    static async logSiteHistorique(siteId = Sites.selectedSiteId, from = AppDate.from, to = AppDate.to, type = null) {
        const r = await historiqueService.getSite({ siteId, dateFrom: from, dateTo: to, type });
        if (r.status !== "success") return [];
        return r.historiques ?? [];
    }

    static async logUserHistorique(userId, siteId = Sites.selectedSiteId, from = AppDate.from, to = AppDate.to, type = null) {
        const r = await historiqueService.getUser({ siteId, userId, dateFrom: from, dateTo: to, type });
        if (r.status !== "success") return [];
        return r.historiques ?? [];
    }

    static groupByDay(rows = []) {
        const days = new Map();
        rows.forEach((h) => {
            if (!days.has(h.businessDate)) days.set(h.businessDate, []);
            days.get(h.businessDate).push(h);
        });
        return [...days].map(([date, items]) => ({ date, items }));
    }
}