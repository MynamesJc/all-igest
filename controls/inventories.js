import { EntryPopup } from "../components/entry-popup.js";
import { ProductPopup } from "../components/product-popup.js";
import { inventoriesService } from "../services/php-services/inventories.js";
import { Entry } from "./entries.js";
import { LocalStorage } from "./localstorage.js";
import { Products } from "./products.js";
import { ReceiptsCategories } from "./receipts-categories.js";
import { Sites } from "./sites.js";

export class Inventories {

    static periods = [["day", "Journalier"], ["week", "Hebdomadaire"], ["month", "Mensuel"], ["year", "Annuel"]];
    static period = "day";
    static range = Inventories.getRange("day");
    static categories = [];
    static categoryId = null;
    static status = "Non vérifié";
    static inventoryData = {
        total : 0,
        cash : 0,
        deposit : 0,
        events : 0,
        interval : 0,
        notice : "",
        statut : ""
    };


    static get entrepId() {
        return LocalStorage.company?.entrepId;
    }


    static get siteId() {
        return Sites.selectedSiteId;
    }


    static async getStockInventory() {
        const { from, to } = Inventories.range;
        const r = await inventoriesService.getStockInventory(
            Inventories.entrepId,
            Inventories.siteId,
            Inventories.categoryId,
            from,
            to
        );
        if (r.status !== "success") return [];
        return r.inventory;
    }

    static async getInventoryPayments(){
        const r = await inventoriesService.getInventoryPayments(Inventories.siteId, ...getDates());
        return r.status === "success" ? r : { cash: 0, deposit: 0, amount : 0};
    };


    // Some ui

    static getRange(period, ref = new Date()) {
        const y = ref.getFullYear(), m = ref.getMonth(), d = ref.getDate();
        const monday = d - ((ref.getDay() + 6) % 7);
        const ranges = {
            day:   [new Date(y, m, d),      new Date(y, m, d + 1)],
            week:  [new Date(y, m, monday), new Date(y, m, monday + 6)],
            month: [new Date(y, m, 1),      new Date(y, m + 1, 0)],
            year:  [new Date(y, 0, 1),      new Date(y, 11, 31)]
        };
        const [from, to] = ranges[period];
        return { from: date_iso(from), to: date_iso(to) };
    }

    static async loadCategories() {
        Inventories.categories = await Products.getOwnerProductsCategories() || [];
        Inventories.categoryId ||= "all";
    }

    static rangeHtml() {
        const all_categories = [{ categoryId: "all", libelle: "Tous" }, ...Inventories.categories];
        const category = all_categories.find(c => c.categoryId === Inventories.categoryId);
        const { from, to } = Inventories.range;
        const bold = (text) => create_simple_text(text, "var(--small-size)", "var(--dark-color)", "start", "600");
        const verified = Inventories.status === "Vérifié & Clôturé";

        return `
            <div class="head-left inventory-range">
                ${create_simple_text(
                    `INVENTAIRE DU ${bold(date_short(date_parse(from)))} AU ${bold(date_short(date_parse(to)))}`,
                    "var(--small-size)", "var(--text-color)", "start", ""
                )}
                ${create_icon_text_button(
                    "",
                    `${category?.libelle ?? "Aucune catégorie"} ${get_icon("chevron down", 14)}`,
                    "var(--primary-color)",
                    "transparent",
                    "start",
                    (e, btn) => show_dropdown(btn, all_categories.map(c => ({
                        text: c.libelle,
                        onclick: () => Inventories.setCategory(c.categoryId)
                    })))
                )}
            </div>
            <div class="head-right inventory-status">
                ${create_simple_text(
                    `STATUT : ${create_simple_text(Inventories.status, "var(--small-size)", verified ? "var(--succes-color)" : "var(--warning-color)", "start", "600")}`,
                    "var(--small-size)", "var(--text-color)", "end", ""
                )}
            </div>
        `;
    }

    static refreshRange() {
        const el = document.querySelector(".inventory-subhead");
        if (el) el.innerHTML = Inventories.rangeHtml();
    }

    static setPeriod(period) {
        Inventories.period = period;
        Inventories.range = Inventories.getRange(period);
        Inventories.refreshRange();
        Inventories.refreshTable?.();
    }

    static setCategory(categoryId) {
        Inventories.categoryId = categoryId;
        Inventories.refreshRange();
        Inventories.refreshTable?.();
    }


    static async build_inventoryHead(reload = false) {
        if (!Inventories.categories.length) await Inventories.loadCategories();

        const content = `
            <div class="head-content">
                <div class="head-left">
                    ${create_scrollable_nav_button(Inventories.periods, (v) => Inventories.setPeriod(v), Inventories.period)}
                </div>
            </div>
            <div class="head-content inventory-subhead">
                ${Inventories.rangeHtml()}
            </div>
        `;

        if(reload){
            document.querySelector(".inventory-top").innerHTML= content;
            return;
        }

        return `
            <div class="inventory-top">
                ${content}
            </div>
        `;
    }


    static async build_inventory(reload = false) {

        const columns = [
            { key: "n",       label: "# ID" },
            { key: "libelle", label: "Articles", render: p => p.libelle.toUpperCase() },
            { key: "image",   label: "Images", render: p => p.image ? `<span class="relative-content"><img class="inventory-img" src="${p.image}" alt=""> ${
                    create_icon_button(get_icon("more-horizontal"), "var(--text-color)", "transparent", (e, btn) => {
                        show_dropdown(btn, [

                            { icon: "info",   text: "Infos",     onclick: () => { }, },
                            { icon: "edit",  text: "Modifier",  onclick: async () => {
                                const product = await Products.getProductById(p.productId);
                                if (product) ProductPopup.showEditProduct(product);
                            }},
                            { icon: "trash", text: "Supprimer", onclick: async () => {
                                const product = await Products.getProductById(p.productId);
                                if (product) ProductPopup.showDeleteProduct(product);
                            }, color: "var(--danger-color)" },
                        ])
                    }, false, {absolute: true, top : "-.9rem", right : "-1.7rem"})
                } </span>` : "—" },
            { key: "initialStock", label: "Stk. initial", render: p => format_number(p.initialStock) },
            { key: "entries",      label: "Entrée", render: p => `<span class="relative-content">${format_number(p.entries)} ${
                    create_icon_button(get_icon("more-horizontal"), "var(--text-color)", "transparent", (e, btn) => {
                        show_dropdown(btn, [

                            { icon: "info",   text: "Infos",     onclick: () => { }, },
                            { icon: "edit",  text: "Modifier",  onclick: async () => {
                                const entry = await Entry.getEntryByProductId(p.productId);
                                if (entry) EntryPopup.showEditentry(entry);
                            }},
                            { icon: "trash", text: "Supprimer", onclick: async () => {
                                const entry = await Entry.getEntryByProductId(p.productId);
                                entry["productName"] = p.libelle;
                                if (entry) EntryPopup.showDeleteEntry(entry);
                            }, color: "var(--danger-color)" },
                        ])
                    } , false, {absolute: true, top : "-.9rem", right : "-1.7rem"})
                } </span>`},
            { key: "entryState",   label: "Statut. E", render: p => ({
                delivered: `<span class="entry-state delivered">LIVRÉE</span>`,
                pending:   `<span class="entry-state pending">N. LIVRÉE</span>`,
                none:      "—"
            })[p.entryState] },
            { key: "totalStock", label: "Stk. total", render: p => format_number(p.totalStock) },
            { key: "finalStock", label: "Stk. final", render: p => format_number(p.finalStock) },
            { key: "prixUnit",   label: "P. unit", render: p => format_number(p.prixUnit) },
            { key: "sales",      label: "Ventes", render: p => format_number(p.sales) },
            { key: "amount",     label: "Montant", render: p => format_number(p.amount) },
            { key: "verifiedStock", label: "Stk. vérif", render: p => p.closed
                ? format_number(p.verifiedStock)
                : `<input class="verif-input" type="number" min="0" data-product-id="${p.productId}" value="${p.verifiedStock ?? ""}">` },
        ];

        const getDates = () => {
            const { from, to } = Inventories.range;
            return [from, Inventories.period === "day" ? from : to];
        };

        const fetchInventory = async () => {
            const inventory = await Inventories.getStockInventory();
            if(inventory) console.log("inventory", inventory);
            return inventory;
        };

        const onInput =  (k, v) =>{
            Inventories.inventoryData[k] = v;
            Inventories.build_inventory_datails(true);
        }

        const footHtml = (cash = 0, deposit = 0, ttc = 0, editable = false) => {
            
            Inventories.inventoryData.total = ttc;

            const label = (t) => create_simple_text(t, "var(--small-size)", "var(--text-color)", "start", "");
            const value = (n) => create_simple_text(format_number(n), "var(--small-size)", "var(--dark-color)", "start", "600");
            const field = (key, n) => editable
                ? create_default_input("0", (v) => { onInput(key,Math.max(0, Math.floor(Number(v) || 0)) )}, "number", "", n || "")
                : value(n);
            const money = (title, content) => `<div class="inventory-total">${label(title)}${content}${label("XOF")}</div>`;

            return `
                ${money("VERSEMENT :", field("cash", cash))}
                ${money("DEPOT :", field("deposit", deposit))}
                ${money("TTC", value(ttc))}
                ${create_simple_button("Verifier", "var(--light-color)", "var(--primary-color)", "", () => {})}
            `;
        };

        let token = 0;

        const renderTable = async () => {
            const table = document.querySelector(".inventory-table");
            const foot  = document.querySelector(".inventory-foot");
            if (!table || !foot) return;

            const current = ++token;
            table.innerHTML = create_default_content(create_spinner_2(""));

            const [list, receipts] = await Promise.all([
                fetchInventory(),
                ReceiptsCategories.getReceipts(Inventories.categoryId, ...getDates())
            ]);
            if (current !== token) return;

            const rows = list.map((p, i) => ({ ...p, n: String(i + 1).padStart(2, "0") }));

            table.innerHTML = create_table(columns, rows, {
                className: "inventory-grid",
                empty: create_default_content(get_icon("search", 40), "Aucun article", "Aucun article dans cette catégorie.")
            });
            const editable = Inventories.period === "day" && Inventories.categoryId != "all";

            foot.innerHTML = footHtml(receipts.cash, receipts.deposit, list.reduce((sum, p) => sum + p.amount, 0), editable);
        };

        Inventories.refreshTable = renderTable;

        if (reload) {
            renderTable();
            return;
        }

        const mount = () => {
            if (document.querySelector(".inventory-table")) return renderTable();
            requestAnimationFrame(mount);
        };
        requestAnimationFrame(mount);

        return `
            <div class="inventory-table"></div>
            <div class="head-content inventory-foot">${footHtml()}</div>
        `;
    }


    static async build_inventory_datails(reload = false){

        let data = Inventories.inventoryData;

        data.statut = Inventories.status
        data.interval = data.total - (data.cash + data.deposit + data.events)
        // data.notice = 

        if(Inventories.categoryId == "all"){
            
            
        }
        
        const verified = data.statut === "Vérifié & Clôturé"
        const label = (t) => create_simple_text(t, "var(--small-size)", "var(--text-color)", "start", "w500");
        const field_price = (title, content) => `<div class="inventory-detail-field dflex-start-1 gap-0.3">${label(title)}${content}${label("XOF")}</div>`;
        const field = (title, content) => `<div class="inventory-detail-field dflex-start-1 gap-0.3">${label(title)}${content}</div>`;

        const content = `
            <span class="title ">
                ${create_simple_text("Détails de caisse", "var(--normal-size)", "var(--primary-color)")}
            </span>
            <div class=" dblock-start-1 gap-05">
                ${field_price("TOTAL VENTE : ", data.total)}
                ${field_price("VERSEMENT : ", data.cash)}
                ${field_price("DEPOT : ", data.deposit)}
                ${field_price("DEPENSES & EVENEMENTS : ", data.events)}
                ${field_price("ECART : ", create_simple_text(data.interval, "var(--small-size)", "var(--danger-color)", "start", "w500"))}
                ${field("REMARQUE : ", "-")}
                ${field("STATUT : ", create_simple_text(data.statut, "var(--small-size)", verified ? "var(--succes-color)" : "var(--warning-color)", "start", "600"))}
            </div>
        `;

        const html = `
            <div class="section inventory-details dblock-start-1">
                ${content}
            </div>
        `;

        if(reload){
            document.querySelector(".inventory-details").innerHTML = content;
        }

        return html;
    }

}