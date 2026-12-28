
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
        if (!u?.userName) return "Owner";
        return u.role ? `${u.userName} (${u.role})` : u.userName;
    }

    static text = {
        commande: ({ cmdId, client, agent, total, paid }) =>
            `Commande ${cmdId} · ${client || "Client anonyme"} · Agent ${agent} · Total ${xof(total)} · Encaissé ${xof(paid)} · Non encaissé ${xof(Math.max(0, total - paid))}`,

        evenement: ({ type, nature, nombre, motif, cashier, amount }) =>
            [
                type === "evenement" ? `Événement ${nature === "entrant" ? "entrant" : "sortant"}` : "",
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


    // Some UI

    static esc(t) {
        return String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    }

    static field(object, label) {
        return object.split(" · ").find(p => p.startsWith(`${label} `))?.slice(label.length + 1);
    }

    static num(t) {
        return Number(String(t ?? "").replace(/[^\d-]/g, "")) || 0;
    }

    static daySummary(date, items, rows) {
        const { field, num } = Historique;
        const commandes = items.filter(h => h.type === "commande");
        const caisse = items.filter(h => h.type === "caisse").at(-1)?.object;
        const sum = (label) => commandes.reduce((s, h) => s + num(field(h.object, label)), 0);

        const regularise = rows
            .filter(h => h.type === "regularisation" && h.object.startsWith(`Régularisation du ${day(date)}`))
            .reduce((s, h) => s + num(h.object.split(" · ")[2]?.split("payé")[0]), 0);

        const format = (n) => n.toLocaleString("fr-FR");

        return [
            `Ventes ${format(caisse ? num(field(caisse, "Vente")) : sum("Total"))}`,
            `Encaissé ${format(caisse ? num(field(caisse, "Encaissé")) : sum("Encaissé"))}`,
            `Reste dû ${format(Math.max(0, sum("Non encaissé") - regularise))}`,
            `Écart ${caisse ? format(num(field(caisse, "Écart"))) : "—"}`,
            `Inventaire : ${(caisse && field(caisse, "Inventaire")) || "Non vérifié"}`
        ].join(" · ");
    }

    static label(h) {
        const p = h.object.split(" · ");
        if (h.type === "commande") return [p[0], p[1], p[3]?.replace("Total ", "")].join(" · ");
        return h.object;
    }

    static renderSiteHistorique(rows = []) {
        if (!rows.length) return create_default_content(get_icon("history", 40), "Aucun historique", "Les activités du site apparaîtront ici.");

        const sorted = [...rows].sort((a, b) =>
            b.businessDate.localeCompare(a.businessDate) || a.created_at.localeCompare(b.created_at));

        return Historique.groupByDay(sorted).map(({ date, items }, i) => {
            const title = new Date(`${date}T00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

            return `
                <details class="histo-day" ${i === 0 ? "open" : ""}>
                    <summary>
                        <span class="histo-title">${title}</span>
                        <div class="histo-summary">${Historique.esc(Historique.daySummary(date, items, rows))}</div>
                    </summary>
                    ${items.map(h => `
                        <div class="histo-row">
                            <span>${h.created_at.slice(11, 16)}</span>
                            <span class="who">(${Historique.esc(Historique.who(h))})</span>
                            <span class="object">${Historique.esc(Historique.label(h))}</span>
                        </div>`).join("")}
                </details>`;
        }).join("");
    }
}