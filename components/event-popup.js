import { Event } from "../controls/events.js";
import { Products } from "../controls/products.js";
import { Inventories } from "../controls/inventories.js";
import { User } from "../controls/users.js";
import { Historique } from "../controls/historiques.js";

export class EventPopup {
    static showAddEvent() { return EventPopup.open_event_form(); }
    static showEditEvent(event) { return EventPopup.open_event_form(event); }

    static async open_event_form(event = null) {

        if(Inventories.status === "Vérifié & Clôturé"){
            create_notify().warn("Inventaire cloturé", "Aucune action d'évènement possible sur cet inventaire.");
            return;
        };

        const editing = !!event;

        const data = editing ? {
            eventId:   event.eventId,
            type:      event.type,
            productId: event.productId,
            nature:    event.nature,
            nombre:    event.nombre,
            amount:    event.amount,
            motif:     event.motif,
            preview:   event.proof,
            file:      null
        } : { type: "depense" };

        const items = [];
        let editItem = null;
        let seq = 0;
        let ov;

        const products = await Products.getOwnerProducts();
        const productOptions = products.map(p => [p.productId, p.libelle]);
        const typeOptions = [["depense", "Dépense"], ["evenement", "Évènement"]];
        const natureOptions = [["entrant", "Entrant (restock)"], ["sortant", "Sortant (destock)"]];
        const typeLabel = (t) => t === "evenement" ? "Évènement" : "Dépense";
        const natureLabel = (n) => n === "entrant" ? "Entrant" : "Sortant";

        const warn = (msg) => create_notify().warn("Attention !", msg);
        const isEvent = () => data.type === "evenement";
        const root = () => document.querySelector(".add-event-popup");
        const close = () => ov.close();

        const computeAmount = () => {
            const p = products.find(x => x.productId == data.productId);
            return p ? Number(p.prixUnit) * (Number(data.nombre) || 0) : 0;
        };

        const refreshAmount = () => {
            if (!isEvent()) return;
            data.amount = computeAmount();
            const out = root().querySelector(".computed-amount");
            if (out) out.textContent = `${format_number(data.amount)} XOF`;
        };

        const isComplete = () => {
            if (!data.type || !data.motif) return false;
            if (isEvent()) return data.productId && data.nature && Number(data.nombre) > 0;
            return Number(data.amount) > 0;
        };

        const set = (key) => (value) => { data[key] = value; };
        const onProduct = (value) => { data.productId = value; refreshAmount(); };
        const onNombre = (value) => { data.nombre = value; refreshAmount(); };

        const toggleFields = () => {
            const ev = root().querySelector(".event-fields");
            const am = root().querySelector(".amount-field");
            if (ev) ev.style.display = isEvent() ? "" : "none";
            if (am) am.style.display = isEvent() ? "none" : "";
        };

        const onType = (value) => {
            data.type = value;
            if (isEvent()) {
                data.amount = "";
                const amount = root().querySelector(".amount-field input");
                if (amount) amount.value = "";
            } else {
                data.productId = "";
                data.nature = "";
                data.nombre = "";
                data.amount = "";
                const pr = root().querySelector(".product-field select");
                const na = root().querySelector(".nature-field select");
                const nb = root().querySelector(".nombre-field input");
                if (pr) pr.value = "";
                if (na) na.value = "";
                if (nb) nb.value = "";
            }
            toggleFields();
            refreshAmount();
        };

        const onPhoto = (value, e) => {
            console.log(value, e);
            const file = value instanceof File ? value : (e?.target?.files?.[0] ?? null);
            data.file = file;
            data.preview = file ? URL.createObjectURL(file) : null;
        };

        const renderPhoto = () => {
            const holder = root().querySelector(".popup-photo");
            if (holder) holder.innerHTML = create_photo_input("Ajouter une preuve", onPhoto, data.preview ?? "");
        };

        const fillInputs = () => {
            const q = (s) => root().querySelector(s);
            if (q(".type-field select")) q(".type-field select").value = data.type ?? "depense";
            if (q(".product-field select")) q(".product-field select").value = data.productId ?? "";
            if (q(".nature-field select")) q(".nature-field select").value = data.nature ?? "";
            if (q(".nombre-field input")) q(".nombre-field input").value = data.nombre ?? "";
            if (q(".amount-field input")) q(".amount-field input").value = isEvent() ? "" : (data.amount ?? "");
            if (q(".motif-field input")) q(".motif-field input").value = data.motif ?? "";
            toggleFields();
            refreshAmount();
            renderPhoto();
        };

        const renderActionBtn = () => {
            const holder = root().querySelector(".event-action");
            if (!holder) return;
            holder.innerHTML = create_simple_button(
                editItem !== null ? "Modifier la ligne" : "Ajouter",
                "var(--text-color)",
                "var(--surface-hover)",
                "auto",
                appendEvent
            );
        };

        const resetForm = () => {
            const type = data.type;
            Object.keys(data).forEach(k => delete data[k]);
            data.type = type;
            editItem = null;
            fillInputs();
            renderActionBtn();
        };

        const renderItems = () => {
            const container = root().querySelector(".event-items");
            if (!container) return;
            container.innerHTML = "";

            items.forEach(ev => {
                const product = products.find(p => p.productId == ev.productId);
                const sub = ev.type === "evenement"
                    ? [typeLabel(ev.type), natureLabel(ev.nature), `${product?.libelle ?? ""} × ${ev.nombre}`, `${format_number(ev.amount)} XOF`]
                    : [typeLabel(ev.type), `${format_number(ev.amount)} XOF`];
                const html = create_listTitle(
                    `<span class="relative-content"><img class="inventory-img" src="${ev.preview ?? ""}" alt=""></span>`,
                    create_simple_text(ev.motif, "var(--normal-size)", "var(--dark-color)", "start", "600"),
                    create_simple_text(sub.join(" • "), "var(--small-size)", "var(--text-color)", "start", "500"),
                    "",
                    `<div class="dflex-start-1 jce aic w-100">
                        ${create_icon_button(get_icon("edit", 15), "var(--text-color)", "", () => editEvent(ev.tid))}
                        ${create_icon_button(get_icon("trash", 15), "var(--danger-color)", "", () => popEvent(ev.tid))}
                    </div>`
                );
                container.insertAdjacentHTML("beforeend", html);
            });
        };

        const snapshot = () => ({
            type:      data.type,
            productId: isEvent() ? data.productId : "",
            nature:    isEvent() ? data.nature : "",
            nombre:    isEvent() ? Number(data.nombre) : 0,
            amount:    isEvent() ? computeAmount() : Number(data.amount),
            motif:     data.motif,
            file:      data.file ?? null,
            preview:   data.preview ?? null
        });

        const appendEvent = () => {
            if (!isComplete()) return warn("Tous les champs sont requis.");

            const item = { tid: editItem ?? ++seq, ...snapshot() };

            if (editItem !== null) {
                const i = items.findIndex(x => x.tid === editItem);
                if (i >= 0) items[i] = item;
            } else {
                items.push(item);
            }

            resetForm();
            renderItems();
        };

        const popEvent = (tid) => {
            const i = items.findIndex(x => x.tid === tid);
            if (i >= 0) items.splice(i, 1);
            if (editItem === tid) resetForm();
            renderItems();
        };

        const editEvent = (tid) => {
            const item = items.find(x => x.tid === tid);
            if (!item) return;

            editItem = item.tid;
            data.type = item.type;
            data.productId = item.productId;
            data.nature = item.nature;
            data.nombre = item.nombre;
            data.amount = item.amount;
            data.motif = item.motif;
            data.file = item.file;
            data.preview = item.preview;

            fillInputs();
            renderActionBtn();
        };

        const payload = (e) => ({
            type:      e.type,
            productId: e.productId,
            nature:    e.nature,
            nombre:    e.nombre,
            amount:    e.amount,
            motif:     e.motif,
            file:      e.file
        });

        const submit = async () => {
            if (editing) {
                if (!isComplete()) return warn("Tous les champs sont requis.");
            } else if (!items.length) {
                return warn("Ajoutez au moins un élément à la liste.");
            }

            const n = create_notify(editing ? "Modification en cours" : "Enregistrement en cours", "Veuillez patienter...");

            try {
                if (editing) {
                    await Event.updateEvent({ eventId: data.eventId, ...payload({ ...data, ...snapshot() }) });
                    await Historique.createHistorique(
                        User.userConnected?.userId,
                        event?.created_at,
                        "evenement",
                        Historique.text.evenement({
                            type : isEvent() ? "evenement" :"depense",
                            nature : isEvent() ? data.nature : "",
                            nombre : isEvent() ? data.nombre : "",
                            motif :isEvent() ? `Modification évènement : ` : "Modification dépense" + data.motif,
                            cashier : `${User.userConnected.userName ?? "Owner"}`,
                            amount : `${data.amount}`
                        })
                    );
                }
                else for (const e of items){
                    const r = await Event.createEvent(payload(e));
                    let even = {};
                    console.log("is e", e);

                    if(r.status === "success" ){
                        const allEvents = await Event.getSiteEvents();
                        if(allEvents){
                            even = allEvents.find(e => e.eventId === r.eventId);
                        }
                    }

                    await Historique.createHistorique(
                        User.userConnected?.userId,
                        even?.created_at,
                        "evenement",
                        Historique.text.evenement({
                            type : isEvent() ? "evenement" : "depense",
                            nature : isEvent() ? e.nature : "",
                            nombre : isEvent() ? e.nombre : "",
                            motif :isEvent() ? `évènement : ` : "dépense" + e.motif,
                            cashier : `${User.userConnected.userName ?? "Owner"}`,
                            amount : `${e.amount}`
                        })
                    );
                } 

                await Inventories.build_inventory(true);
                await Event.buildEvent(true);
                await Inventories.build_inventory_datails(true);

                n.success("Terminée");
                close();
            } catch (err) {
                console.error(err);
                n.error("Échec", err.message || "L'opération a échoué.");
            }
        };

        const content = `
            <div class="add-event-popup popup">

                <div class="popup-header">
                    ${create_listTitle(
                        get_icon(editing ? "edit" : "inventory"),
                        create_simple_text("Évènement & Dépenses", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text(editing ? "Modifier cet enregistrement" : "Ajouter les évènements de ventes", "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)
                    )}
                </div>

                <div class="popup-body scrollable-content">

                    <div class="type-field">
                        ${create_field("Type", create_select_input("Sélectionner un type", typeOptions, onType, data.type))}
                    </div>

                    <div class="event-fields">
                        <div class="product-field">
                            ${create_field("Sélectionner un produit", create_select_input("Aucun produit sélectionné", productOptions, onProduct, data.productId))}
                        </div>
                        <div class="dflex-start-1 w-100 aie">
                            <div class="nature-field" style="flex:1">
                                ${create_field("Nature", create_select_input("Entrant / Sortant", natureOptions, set("nature"), data.nature))}
                            </div>
                            <div class="nombre-field" style="flex:1">
                                ${create_field("Nombre", create_default_input("", onNombre, "number", "", data.nombre))}
                            </div>
                        </div>
                        ${create_field("Montant calculé", `<span class="computed-amount">0 XOF</span>`)}
                    </div>

                    <div class="amount-field">
                        ${create_field("Montant", create_default_input("", set("amount"), "number", "", isEvent() ? "" : data.amount))}
                    </div>

                    <div class="dflex-start-1 w-100 aic">
                        <div class="motif-field" style="flex:1">
                            ${create_field("Motif", create_default_input("", set("motif"), "text", "", data.motif))}
                        </div>
                        <div class="popup-photo" style="flex:1"></div>
                    </div>

                    ${editing ? "" : `
                        <div class="event-action dflex-start-1 w-100 jce aic"></div>
                        <div class="event-items"></div>
                    `}

                </div>

                <div class="popup-actions">
                    ${create_simple_button("Annuler", "var(--text-color)", "var(--surface-hover)", "auto", close)}
                    ${create_simple_button(editing ? "Modifier" : "Valider", "#fff", "var(--primary-color)", "auto", submit)}
                </div>

            </div>
        `;

        ov = create_overlay(content, true, "center");
        toggleFields();
        refreshAmount();
        renderPhoto();
        renderActionBtn();
        return ov;
    }

    static async showDeleteEvent(event) {

        if(Inventories.status === "Vérifié & Clôturé"){
            create_notify().warn("Inventaire cloturé", "Aucune action d'évènement possible sur cet inventaire.");
            return;
        };

        const ok = await create_alert(
            "Supprimer cet enregistrement",
            event.type === "evenement"
                ? `"${event.motif}" sera supprimé et le stock du produit sera rétabli.`
                : `"${event.motif}" sera définitivement supprimé.`,
            "Annuler",
            "Supprimer"
        );
        if (!ok) return;

        const n = create_notify("Suppression en cours", "Veuillez patienter...");

        try {
            await Event.deleteEvent(event.eventId);
            await Historique.createHistorique(
                User.userConnected?.userId,
                event?.created_at,
                "evenement",
                Historique.text.evenement({
                    type : isEvent() ? "evenement" : "depense",
                    nature : isEvent() ? event.nature : "",
                    nombre : isEvent() ? event.nombre : "",
                    motif :isEvent() ? `Modification évènement : ` : "Modification dépense" + event.motif,
                    cashier : `${User.userConnected.userName ?? "Owner"}`,
                    amount : `${event.amount}`
                })
            );

            await Inventories.build_inventory(true);
            await Event.buildEvent(true);
            await Inventories.build_inventory_datails(true);

            n.success("Terminée");
        } catch (err) {
            console.error(err);
            n.error("Échec", err.message || "La suppression a échoué.");
        }
    }
}