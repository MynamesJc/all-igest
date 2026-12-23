import { EventPopup } from "../components/event-popup.js";
import { eventsService } from "../services/php-services/events.js";
import { AppDate } from "./app-date.js";
import { Inventories } from "./inventories.js";
import { Sites } from "./sites.js";
import { User } from "./users.js";



const TYPES = { depense: "DÉPENSE", evenement: "ÉVÈNEMENT" };
const NATURES = { entrant: "ENTRANT", sortant: "SORTANT" };

const signed = (e) => e.type === "evenement" && e.nature === "entrant" ? -Number(e.amount) : Number(e.amount);

const context = () => ({
    userId:   User.userConnected?.userId,
    siteId:   Sites.selectedSiteId,
    entrepId: User.company?.entrepId
});

export class Event {
    static events = [];
    
    static async createEvent(event) {
        return eventsService.create({ ...context(), ...event });
    }

    static async deleteEvent(eventId) {
        const r = await eventsService.remove({ ...context(), eventId });
        if (r.status !== "success") throw new Error(r.message || "La suppression a échoué.");
        return r;
    }


    static async updateEvent(event) {
        return eventsService.update({ ...context(), ...event });
    }

    static async getSiteEvents(from = AppDate.from, to = AppDate.to) {

        const r = await eventsService.getSiteEvents({
            siteId:   Sites.selectedSiteId,
            entrepId: User.company?.entrepId,
            from,
            to
        });

        return r.events ?? [];
    }

    

    static async buildEvent(reload = false) {
        const columns = [
            { key: "n", label: "# ID" },
            { key: "motif", label: "Motif", render: e => e.motif ?? "—" },
            { key: "proof", label: "Preuve", render: e => e.proof
                ? `<span class="relative-content"><img class="inventory-img" src="${e.proof}" alt=""></span>`
                : "—" },
            { key: "type", label: "Type", render: e => `<span class="event-type ${e.type}">${TYPES[e.type] ?? "—"}</span>` },
            { key: "nature", label: "Nature", render: e => e.nature ? `<span class="event-nature ${e.nature}">${NATURES[e.nature]}</span>` : "—" },
            { key: "created_at", label: "Date - Heure", render: e => format_datetime(e.created_at) },
            { key: "cashier", label: "Caisse", render: e => e.cashier ?? "Owner" },
            { key: "amount", label: "Montant", render: e => {
                const v = signed(e);
                return `<span class="${v < 0 ? "negative" : ""}">${v < 0 ? "- " : ""}${format_number(Math.abs(v))}</span>`;
            }},
            { key: "actions", label: "Action", render: e => `<span class="relative-content">${
                create_icon_button(get_icon("more-horizontal"), "var(--text-color)", "transparent", (ev, btn) => {
                    show_dropdown(btn, [
                        { icon: "edit",  text: "Modifier",  onclick: () => EventPopup.showEditEvent(e) },
                        { icon: "trash", text: "Supprimer", onclick: () => EventPopup.showDeleteEvent(e), color: "var(--danger-color)" }
                    ]);
                })
            }</span>` }
        ];

        const footHtml = (ttc = 0, depense = 0) => `
            ${create_simple_text("TTC DEPENSES :", "var(--small-size)", "var(--text-color)", "end", "500")}
            ${create_simple_text(`${format_number(depense)} XOF`, "var(--normal-size)", "var(--dark-color)", "end", "700")}

            ${create_simple_text("TTC EVENTS :", "var(--small-size)", "var(--text-color)", "end", "500")}
            ${create_simple_text(`${format_number(ttc - depense)} XOF`, "var(--normal-size)", "var(--dark-color)", "end", "700")}
        `;

        let token = 0;

        const renderContent = async () => {
            const table = document.querySelector(".event-table");
            const foot  = document.querySelector(".event-ttc");
            if (!table || !foot) return;

            const current = ++token;
            table.innerHTML = create_default_content(create_spinner_2(""));

            const list = await Event.getSiteEvents();
            if (current !== token) return;

            Event.events = list;
            const rows = list.map((e, i) => ({ ...e, n: String(i + 1).padStart(2, "0") }));
            const ttc = rows
            .filter(e => e.nature !== "entrant" )
            .reduce((sum, e) => sum + signed(e), 0);

            const depense = rows
            .filter(e => e.type == "depense")
            .reduce((sum, e) => sum + signed(e), 0);

            Inventories.inventoryData.events = ttc - depense;
            Inventories.inventoryData.depense = depense;
            await Inventories.build_inventory(true);
            await Inventories.build_inventory_datails(true);
            

            table.innerHTML = create_table(columns, rows, {
                className: "event-grid",
            });
            foot.innerHTML = footHtml(ttc,  depense);
        };

        Event.refreshTable = renderContent;

        if (reload) {
            renderContent();
            return;
        }

        const mount = () => {
            if (document.querySelector(".event-table")) return renderContent();
            requestAnimationFrame(mount);
        };
        requestAnimationFrame(mount);

        return `
            <span class="title event-title">
                ${create_simple_text("Évènements & Dépenses", "var(--normal-size)","var(--primary-color)", "", "", "", "", true)}
            </span>
            <div class="event-table"></div>
            <div class="event-ttc dflex-start-1 w-100 jce aic">${footHtml()}</div>
        `;
    }
}