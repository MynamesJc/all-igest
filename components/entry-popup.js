import { Entry } from "../controls/entries.js";
import { Historique } from "../controls/historiques.js";
import { Inventories } from "../controls/inventories.js";
import { Products } from "../controls/products.js";
import { User } from "../controls/users.js";
import { Validator } from "../controls/validators.js";

export class EntryPopup {
    static showAddEntry() { return EntryPopup.open_entry_form(); }
    static showEditentry(entry) { return EntryPopup.open_entry_form(entry); }

    static async open_entry_form(entry = null) {

        if(Inventories.status === "Vérifié & Clôturé"){
            create_notify().warn("Inventaire cloturé", "Aucune action d'entrée fournisseur possible sur cet inventaire.");
            return;
        };

        const editing = !!entry;

        const data = editing ? {
            entryId:   entry.entryId,
            productId: entry.productId,
            supplier:  entry.supplier,
            quantity:  entry.quantity,
        } : {};

        const entries = [];
        const products = await Products.getOwnerProducts();
        const options = products.map(p => [p.productId, p.libelle]);
        let editItem = null;

        const findProduct = (productId) =>{
            return products.find(p => p.productId === productId);
        }

        const fillInputs = () => {
            const body = document.querySelector(".add-entry-popup .popup-body");
            const select = body.querySelector("select");
            const qty = body.querySelector("input[type='number']");
            if (select) select.value = data.productId ?? "";
            if (qty) qty.value = data.quantity ?? "";
        };

        const renderActionBtn = () => {
            const holder = document.querySelector(".entry-action");
            if (!holder) return;
            holder.innerHTML = create_simple_button(
                editItem !== null ? "Modifier la ligne" : "Ajouter à la liste",
                "var(--primary-color)",
                "var(--surface-hover)",
                "auto",
                appendEntry
            );
        };

        const appendEntry = () => {
            if (!isComplete()) return warn("Tous les champs sont requis.");

            const item = { supplier: data.supplier, productId: data.productId, quantity: data.quantity };

            if (editItem !== null) {
                const next = entries
                    .filter(e => e.productId == editItem || e.productId != item.productId)
                    .map(e => e.productId == editItem ? item : e);
                entries.splice(0, entries.length, ...next);
            } else {
                const i = entries.findIndex(e => e.productId == item.productId);
                if (i >= 0) entries[i] = item;
                else entries.push(item);
            }

            editItem = null;
            data.productId = "";
            data.quantity = "";

            fillInputs();
            renderActionBtn();
            renderEntries();
        };

        const popEntry = (id) => {
            const i = entries.findIndex(e => e.productId == id);
            if (i >= 0) entries.splice(i, 1);

            if (editItem == id) {
                editItem = null;
                data.productId = "";
                data.quantity = "";
                fillInputs();
                renderActionBtn();
            }

            renderEntries();
        };

        const editeEntry = (id) => {
            const item = entries.find(e => e.productId == id);
            if (!item) return;

            editItem = item.productId;
            data.productId = item.productId;
            data.quantity = item.quantity;
            data.supplier = item.supplier;

            fillInputs();
            renderActionBtn();
        };

        const warn = (msg) => create_notify().warn("Attention !", msg);
        const isComplete = () => data.supplier && data.productId && data.quantity;

        const renderEntries = () => {
            const container = document.querySelector(".entry-items");
            container.innerHTML = "";

            entries.forEach(e => {
                const product = products.find(p => p.productId == e.productId);
                const html = create_listTitle(
                    `<span class="relative-content"><img class="inventory-img" src="${product?.image ?? ""}" alt=""></span>`,
                    create_simple_text(product?.libelle ?? "", "var(--normal-size)", "var(--dark-color)", "start", "600"),
                    create_simple_text(`${e.quantity} • ${e.supplier}`, "var(--small-size)", "var(--text-color)", "start", "500"),
                    "",
                    `<div class="dflex-start-1 jce aic w-100">
                        ${create_icon_button(get_icon("edit", 15), "var(--text-color)", "", () => {editeEntry(e.productId)})}
                        ${create_icon_button(get_icon("trash", 15), "var(--danger-color)", "", () => popEntry(e.productId))}
                    </div>`
                );
                container.insertAdjacentHTML("beforeend", html);
            });
        };

        const set = (key) => (value) => { data[key] = value; };
        let ov;
        const close = () => ov.close();

        const submit = async () => {
            if (editing) {
                if (!isComplete()) return warn("Tous les champs sont requis.");
            } else if (!entries.length) {
                return warn("Ajoutez au moins un produit à la liste.");
            }

            const n = create_notify(editing ? "Modification en cours" : "Création en cours", "Veuillez patienter...");

            try {
                if (editing){
                    await Entry.updatedEntry(data);
                    await Historique.createHistorique(
                        User.userConnected?.userId,
                        entry?.created_at,
                        "stock",
                        Historique.text.stock({
                            label : "Modification entrée",
                            product : findProduct(data.productId)?.libelle,
                            qty : data.quantity
                        })
                    );
                } 
                else for (const e of entries) {
                    await Entry.createEntry(e);
                    let ent = await  Entry.getEntryByProductId(e.productId);
                    if(ent){
                        await Historique.createHistorique(
                            User.userConnected?.userId,
                            ent?.created_at,
                            "stock",
                            Historique.text.stock({
                                label : "Entrée",
                                product : findProduct(e.productId)?.libelle,
                                qty : e.quantity
                            })
                        );
                    }
                }

                await Inventories.build_inventory(true);
                await Inventories.build_inventory_datails(true);
                

                n.success("Terminée");

                close();
            } catch (err) {
                console.error(err);
                n.error("Échec", err.message || "L'opération a échoué.");
            }
        };

        const content = `
            <div class="add-entry-popup popup">

                <div class="popup-header">
                    ${create_listTitle(
                        get_icon(editing ? "edit" : "stock-in"),
                        create_simple_text("Entrées Fournisseurs", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text(editing ? "Modifier une entrée fournisseur" : "Ajouter une entrée fournisseur", "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)
                    )}
                </div>

                <div class="popup-body scrollable-content">

                    ${create_field("Fournisseur", create_default_input("", set("supplier"), "text", "", data.supplier))}
                    ${create_field("Sélectionner un produit",
                        create_select_input("Aucun produit sélectionné", options, set("productId"), data.productId))}
                    ${create_field("Quantité", create_default_input("", set("quantity"), "number", "", data.quantity))}

                    ${editing ? "" : `
                        ${editing ? "" : `
                            <div class="entry-action dflex-start-1 w-100 jce aic "></div>
                            <div class="entry-items"></div>
                        `}
                    `}

                    

                </div>

                <div class="popup-footer">
                    <div class="popup-actions">
                        ${create_simple_button("Annuler", "var(--text-color)", "var(--surface-hover)", "auto", close)}
                        ${create_simple_button(editing ? "Modifier" : "Valider", "#fff", "var(--primary-color)", "auto", submit)}
                    </div>
                </div>

            </div>
        `;

        ov = create_overlay(content, true, "center");
        renderActionBtn();
        return ov;
    }

    static async showDeleteEntry(entry) {

        if(Inventories.status === "Vérifié & Clôturé"){
            create_notify().warn("Inventaire cloturé", "Aucune action d'entrée fournisseur possible sur cet inventaire.");
            return;
        };
        
        const ok = await create_alert(
            "Supprimer cette entrée",
            `${entry.quantity} sera définitivement prélevé du stock initial pour le produit ${entry.productName}`,
            "Annuler",
            "Supprimer"
        );
        if (!ok) return;

        const n = create_notify("Suppression en cours", "Veuillez patienter...");

        try {
            await Entry.deleteEntry(entry.entryId);
            await Historique.createHistorique(
                User.userConnected?.userId,
                entry?.created_at,
                "stock",
                Historique.text.stock({
                    label : "Suppression d'entrée",
                    product : entry.productName,
                    qty : entry.quantity
                })
            );

            await Inventories.build_inventory(true);
            await Inventories.build_inventory_datails(true);

             n.success("Terminée");
             
        } catch (err) {
            console.error(err);
            n.error("Échec", err.message || "La suppression a échoué.");
        }
    }
}