import { AppDate } from "./app-date.js";
import { Sites } from "./sites.js";
import { activitiesService } from "../services/php-services/activities.js";
import { User } from "./users.js";

export class Activities {

    static token = 0;
    static refreshTable = null;

    static levels = { A: "Owner", B: "Gérant", C: "Caissier", D: "Agent" };

    static empty() {
        return { ordersCount: 0, sales: 0, paid: 0, unpaid: 0, cash: 0, deposit: 0, cashed: 0 };
    }

    static async getSiteActivities(from = AppDate.from, to = AppDate.to) {
        const r = await activitiesService.getSiteActivities(Sites.selectedSiteId, from, to);
        if (r.status !== "success") return { activities: [], totals: Activities.empty() };
        return { activities: r.activities ?? [], totals: r.totals ?? Activities.empty() };
    }

    static async getUserActivities(userId, from = AppDate.from, to = AppDate.to) {
        const r = await activitiesService.getUserActivities(Sites.selectedSiteId, userId, from, to);
        if (r.status !== "success") return null;
        return r.activity ?? null;
    }

    

    static async buildIpointActivities(reload = false) {
        const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[c]);

        const fmt   = (n) => `${format_number(n)} XOF`;
        const money = (key, color = "") => (u) =>
            `<span${color && u[key] > 0 ? ` style="color:${color}"` : ""}>${fmt(u[key])}</span>`;

        const columns = [
            { key: "name", label: "Agent", render: (u) => create_listTitle(User.createMemberProfile(u.picture || User.company?.logoUrl, esc(u.name || User.company?.name || "—")), esc(u.name || User.company?.name || "—"), esc(Activities.levels[u.level] || u.role || "")) },
            { key: "ordersCount", label: "Commandes",    align: "right", render: (u) => format_number(u.ordersCount) },
            { key: "sales",       label: "Ventes",       align: "right", render: money("sales") },
            { key: "paid",        label: "Payé",         align: "right", render: money("paid") },
            { key: "unpaid",      label: "Reste dû",     align: "right", render: money("unpaid", "var(--danger-color)") },
            { key: "cash",        label: "Espèces",      align: "right", render: money("cash") },
            { key: "deposit",     label: "Transactions", align: "right", render: money("deposit") },
            { key: "cashed",      label: "Encaissé",     align: "right", render: money("cashed") },
        ];

        const footHtml = (sales = 0) => `
            ${create_simple_text("TOTAL VENTES :", "var(--small-size)", "var(--text-color)", "end", "500")}
            ${create_simple_text(fmt(sales), "var(--normal-size)", "var(--dark-color)", "end", "700")}
        `;

        let token = 0;


        const renderContent = async () => {
            const table = document.querySelector(".activities-table");
            const foot  = document.querySelector(".activities-foot");
            if (!table || !foot) return;

            const current = ++token;
            table.innerHTML = create_default_content(create_spinner_2(""));

            const { activities, totals } = await Activities.getSiteActivities();
            if (current !== token) return;

            table.innerHTML = create_table(columns, activities, {
                className: "activities-grid",
                empty: create_default_content(get_icon("search", 40), "Aucune activité", "Aucune activité sur ce site pour cette période.")
            });
            foot.innerHTML = footHtml(totals.sales);
        };


        Activities.refreshTable = renderContent;

        if (reload) {
            renderContent();
            return;
        }

        const mount = () => {
            if (document.querySelector(".activities-table")) return renderContent();
            requestAnimationFrame(mount);
        };
        requestAnimationFrame(mount);

        return `
            <span class="title activities-title">
                ${create_simple_text("Activités", "var(--normal-size)", "var(--primary-color)", "", "", "", "", true)}
            </span>
            <div class="activities-table"></div>
            <div class="activities-foot dflex-start-1 w-100 jce aic">${footHtml()}</div>
        `;
    }
}