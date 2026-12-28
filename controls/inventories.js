import { EntryPopup } from "../components/entry-popup.js";
import { ProductPopup } from "../components/product-popup.js";
import { inventoriesService } from "../services/php-services/inventories.js";
import { AppDate } from "./app-date.js";
import { Entry } from "./entries.js";
import { Historique } from "./historiques.js";
import { LocalStorage } from "./localstorage.js";
import { Products } from "./products.js";
import { ReceiptsCategories } from "./receipts-categories.js";
import { Sites } from "./sites.js";
import { User } from "./users.js";

export class Inventories {

    static periods = [["day", "Journalier"], ["week", "Hebdomadaire"], ["month", "Mensuel"], ["year", "Annuel"]];
    static period = "day";

    static get range() {
        return Inventories.getRange(Inventories.period, date_parse(AppDate.iso));
    }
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
        statut : "",
        depense : 0,
        cashExpected : 0,
    };


    static get entrepId() {
        return LocalStorage.company?.entrepId;
    }


    static get siteId() {
        return Sites.selectedSiteId;
    }

    static verifiedDraft = {};

    static draftKey(productId) {
        return `${Inventories.getDates().join("|")}|${productId}`;
    }

    static getVerified(p) {
        return Inventories.verifiedDraft[Inventories.draftKey(p.productId)]?.verifiedStock ?? p.verifiedStock ?? "";
    }

    static setVerified(productId, finalStock, prixUnit, v) {
        Inventories.verifiedDraft[Inventories.draftKey(productId)] = {
            productId,
            finalStock,
            prixUnit,
            verifiedStock: v === "" ? "" : Math.max(0, Math.floor(Number(v) || 0))
        };
    }

    static collectVerified() {
        const prefix = `${Inventories.getDates().join("|")}|`;
        return Object.entries(Inventories.verifiedDraft)
            .filter(([k, d]) => k.startsWith(prefix) && d.verifiedStock !== "")
            .map(([, d]) => d);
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


    static async changeStock(p, deliver) {
        const entry = await Entry.getEntryByProductId(p.productId, ...Inventories.getDates(), deliver ? 0 : 1);
        if (!entry) return { status: "error", message: "Entrée introuvable" };


        const r = deliver ? await Entry.deliver(entry.entryId) : await Entry.undeliver(entry.entryId);
        if (r.status !== "success") return r;

        await Historique.createHistorique(
            User.userConnected?.userId,
            entry?.created_at,
            "stock",
            Historique.text.stock({
                label : deliver ? "Stockage de livraison effectuée" : "Déstockage de livraison effectuée",
                product : p.libelle,
                qty : entry.quantity
            })
        );

        Inventories.build_inventory(true);
        Inventories.build_inventory_datails(true);
        return r;
    }

    static increaseStock(p) {
        return Inventories.changeStock(p, true);
    }

    static decreaseStock(p) {
        return Inventories.changeStock(p, false);
    }


    static getDates() {
        const { from, to } = Inventories.range;
        return [from, to];
    }

    static async getInventoryPayments() {
        const r = await inventoriesService.getInventoryPayments(Inventories.siteId, ...Inventories.getDates());
        return r.status === "success" ? r : { cash: 0, deposit: 0, amount: 0 };
    }

    static async saveInventory(inventory) {
        const entrepId = Inventories.entrepId;
        const siteId = Inventories.siteId;
        const userId = User.userConnected?.userId;
        const [inventoryDate] = Inventories.getDates();

        if (Inventories.period !== "day") return { status: "error", message: "Passez en mode journalier" };
        if (!entrepId || !siteId || !userId) return { status: "error", message: "Paramètres manquants" };
        if (!inventory?.length) return { status: "error", message: "Inventaire vide" };

        const r = await inventoriesService.saveInventory({ entrepId, siteId, userId, inventoryDate, inventory });

        if (r.status !== "success") {
            console.error("[saveInventory]", r.message);
            return { status: "error", message: r.message || "Enregistrement impossible" };
        }

        return r;
    }


    // FOR INVENTORY

    static compute(p) {
        const v = Inventories.getVerified(p);
        if (v === "") return { finalStock: p.finalStock, sales: p.sales, amount: p.amount, interval: 0 };
        const sales = Math.max(0, p.totalStock - Number(v));
        const amount = sales * p.prixUnit;
        return { finalStock: Number(v), sales, amount, interval: amount - p.amount };
    }

    static cell(p, key) {
        return `<span data-cell="${key}-${p.productId}">${format_number(Inventories.compute(p)[key])}</span>`;
    }


    static verifiedGap() {
        return Inventories.collectVerified()
            .reduce((s, e) => s + (e.verifiedStock - e.finalStock) * e.prixUnit, 0);
    }

    static updateRow(p) {
        const r = Inventories.compute(p);
        ["finalStock", "sales", "amount"].forEach(key => {
            const el = document.querySelector(`[data-cell="${key}-${p.productId}"]`);
            if (el) el.textContent = format_number(r[key]);
        });
        Inventories.updateTotals();
    }


    static updateTotals() {
        const total = Inventories.totalAmount(Inventories.currentList);
        Inventories.inventoryData.total = total;

        const el = document.querySelector('[data-total="ttc"]');
        if (el) el.innerHTML = create_simple_text(format_number(total), "var(--small-size)", "var(--dark-color)", "start", "600");

        Inventories.build_inventory_datails(true);
    }


    // Some ui

    static getRange(period, ref = new Date()) {
        const y = ref.getFullYear(), m = ref.getMonth(), d = ref.getDate();
        const monday = d - ((ref.getDay() + 6) % 7);
        const ranges = {
            day:   [new Date(y, m, d),      new Date(y, m, d)],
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
        Inventories.refreshRange();
        Inventories.refreshTable?.();
    }


    static setCategory(categoryId) {
        Inventories.categoryId = categoryId;
        Inventories.refreshRange();
        Inventories.refreshTable?.();
    }

    static totalAmount(list) {
        return list.reduce((sum, p) => sum + (Inventories.getVerified(p) === ""
            ? p.amount + (p.verifiedInterval || 0)
            : Inventories.compute(p).amount), 0);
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
                            { icon: "edit", text: "Modifier", onclick: async () => {
                                const entry = await Entry.getEntryByProductId(p.productId, ...Inventories.getDates());
                                if (entry) EntryPopup.showEditentry(entry);
                            }},
                            { icon: "trash", text: "Supprimer", onclick: async () => {
                                const entry = await Entry.getEntryByProductId(p.productId, ...Inventories.getDates());
                                if (!entry) return;
                                entry["productName"] = p.libelle;
                                EntryPopup.showDeleteEntry(entry);
                            }, color: "var(--danger-color)" },
                        ])
                    } , false, {absolute: true, top : "-.9rem", right : "-1.7rem"})
                } </span>`},
            { key: "entryState", label: "Statut. E", render: p => ({
                delivered: create_simple_button(
                    `<span class="entry-state delivered">LIVRÉE</span>`,
                    "inherit",
                    "transparent",
                    "",
                    async () => {
                        const r = await Inventories.decreaseStock(p);
                        if (r.status !== "success")  {
                            const n = create_notify();
                            n.success(r.message);
                        };
                    }
                ),
                pending: create_simple_button(
                    `<span class="entry-state pending">N. LIVRÉE</span>`,
                    "inherit",
                    "transparent",
                    "",
                    async () => {
                        const r = await Inventories.increaseStock(p);
                        if (r.status !== "success") {
                            const n = create_notify();
                            n.success(r.message);
                        };
                    }
                ),
                none: "—"
            })[p.entryState] },
            { key: "totalStock", label: "Stk. total", render: p => format_number(p.totalStock) },
            { key: "finalStock", label: "Stk. final", render: p => Inventories.cell(p, "finalStock") },
            { key: "prixUnit",   label: "P. unit", render: p => format_number(p.prixUnit) },
            { key: "sales",  label: "Ventes",  render: p => Inventories.cell(p, "sales") },
            { key: "amount", label: "Montant", render: p => Inventories.cell(p, "amount") },
            { key: "verifiedStock", label: "Stk. vérif", render: p => p.closed
                ? format_number(p.verifiedStock)
                : create_simple_input("0", "transparent", (v) => {
                    Inventories.setVerified(p.productId, p.finalStock, p.prixUnit, v);
                    Inventories.updateRow(p);
                }, "", Inventories.getVerified(p), "number") },
        ];


        const fetchInventory = () => Inventories.getStockInventory();

        const fetchReceipts = () => Inventories.categoryId === "all"
            ? Inventories.getInventoryPayments()
            : ReceiptsCategories.getReceipts(Inventories.categoryId, ...Inventories.getDates());

        const onInput =  (k, v) =>{
            Inventories.inventoryData[k] = v;
            Inventories.build_inventory_datails(true);
        }

        const footHtml = (cash = 0, deposit = 0, ttc = 0, editable = false) => {
            Inventories.inventoryData.total   = ttc;
            Inventories.inventoryData.cash    = cash;
            Inventories.inventoryData.deposit = deposit;

            const label = (t) => create_simple_text(t, "var(--small-size)", "var(--text-color)", "start", "");
            const value = (n) => create_simple_text(format_number(n), "var(--small-size)", "var(--dark-color)", "start", "600");
            const field = (key, n) => editable
                ? create_default_input("0", (v) => { onInput(key, Math.max(0, Math.floor(Number(v) || 0))) }, "number", "", n || "")
                : value(n);
            const money = (title, content) => `<div class="inventory-total">${label(title)}${content}${label("XOF")}</div>`;
            
            return `
                ${money("ENCAISSE :", field("cash", cash))}
                ${money("VERSEMENT :", field("cash", cash - Inventories.inventoryData.depense))}
                ${money("DEPOT :", field("deposit", deposit))}
                ${money("TTC", `<span data-total="ttc">${value(ttc)}</span>`)}
                
                ${Inventories.status === "Vérifié & Clôturé"  ? "" : create_simple_button("Verifier", "var(--light-color)", "var(--primary-color)", "", () => {Inventories.verifyInventory()})}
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
                fetchReceipts()
            ]);
            if (current !== token) return;

            Inventories.currentList = list;

            const rows = list.map((p, i) => ({ ...p, n: String(i + 1).padStart(2, "0") }));

            table.innerHTML = create_table(columns, rows, {
                className: "inventory-grid",
                empty: create_default_content(get_icon("search", 40), "Aucun article", "Aucun article dans cette catégorie.")
            });

            const editable = Inventories.period === "day" && Inventories.categoryId != "all";
            const statut = Number(list.length > 0 && list.every(p => p.closed));
            const total = Inventories.totalAmount(list);
            Inventories.status = statut === 1 ? "Vérifié & Clôturé" : "Non vérifié";

            Inventories.inventory = list;
            Inventories.currentList = list;
            Inventories.inventoryData.cashExpected = receipts.cash;
            foot.innerHTML = footHtml(receipts.cash, receipts.deposit, total, editable);
            Inventories.build_inventoryHead(true);
            Inventories.build_inventory_datails(true);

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


    static async build_inventory_datails(reload = false) {
        const data = Inventories.inventoryData;
        data.statut   = Inventories.status;
        data.caisseCash = data.cash;
        data.cash = data.cash  - data.depense;
        data.interval = data.total - (data.cash + data.deposit + data.depense + data.events);

        const verified = data.statut === "Vérifié & Clôturé";
        const money = (n) => Math.round(Number(n) || 0).toLocaleString("fr-FR");

        const line = (label, n, tone = "") => `
            <div class="cash-line ${tone}">
                <span>${label}</span>
                <i></i>
                <b>${money(n)}</b>
            </div>`;

        const gap = Math.round(Number(data.interval) || 0);
        const [state, message] = gap === 0 ? ["ok", "CAISSE EQUILIBREE"]
            : gap > 0 ? ["bad", "ECART DE CAISSE"]
            : ["extra", "EXCEDENT EN CAISSE"];

        const content = `
            <div class="cash-head">
                <span>DETAILS DE CAISSE</span>
                <em class="${verified ? "closed" : ""}">${data.statut}</em>
            </div>
            <div class="cash-hero">
                <span>Total des ventes</span>
                <strong>${money(data.total)} <small>XOF</small></strong>
            </div>
            <div class="cash-group">
                <p>Argent reçu</p>
                ${line("ENCAISSE", data.caisseCash)}
                ${line("VERSEMENT", data.cash)}
                ${line("DEPOT", data.deposit)}
            </div>
            <div class="cash-group">
                <p>Sorties</p>
                ${line("DEPENSES", data.depense, "out")}
                ${line("EVENEMENTS", data.events, "out")}
            </div>
            <div class="cash-result ${state}">
                <span>${message}</span>
                <strong>${money(Math.abs(gap))} <small>XOF</small></strong>
            </div>
        `;

        if (reload) {
            const el = document.querySelector(".inventory-details");
            if (el) el.innerHTML = content;
        }

        return `
            <div class="section inventory-details dblock-start-1">${content}</div>
        `;
    }


    static showValidadeInventoriePopup(before, after, onConfirm) {
        const text = (t, color = "var(--text-color)", weight = "", size = "var(--small-size)" ) =>
            create_simple_text(t, "var(--small-size)", color, "start", weight);

        const line = (label, n) => `<div class="validate-line">
            ${text(label)}
            ${text(`${format_number(n)} XOF`, n < 0 ? "var(--danger-color)" : "var(--dark-color)", "600")}
        </div>`;

        const block = (title, data) => `<div class="validate-block">
            ${text(title, "var(--dark-color)", "600")}
            ${line("Total", data.total)}
            ${line("Écart", data.gap)}
        </div>`;

        let overlay;

        const cancel = create_simple_button("Annuler", "var(--dark-color)", "var(--hover-color)", "", () => overlay.close());

        const confirm = create_simple_button("Confirmer", "var(--light-color)", "var(--primary-color)", "", async (e, btn) => {
            set_button_simulating(btn, true);
            const ok = await onConfirm();
            set_button_simulating(btn, false);
            if (ok) overlay.close();
        });

        overlay = create_overlay(`
            <div class="popup validate-popup">
                <div class="popup-header">
                    ${create_listTitle(
                        "", 
                        text("Etat de caisse", "var(--dark-color)", "600", "var(--middle-size)"),
                        date_short(date_parse(Inventories.getDates()[0])),

                    )}
                </div>
                <div class="popup-body">
                    ${block("Avant vérification", before)}
                    <div class="validate-divider"></div>
                    ${block("Après vérification", after)}
                </div>
                <div class="popup-footer">
                    <div class="popup-actions">${cancel}${confirm}</div>
                </div>
            </div>
        `, true, "center", false, true);
    }


    static async verifyInventory() {
        if(Inventories.categoryId != "all"){
            create_notify.warn("Attention", "L'inventaire est vérifié pour toutes les catégories.");
            return;
        }
        const n = create_notify("Inventaire", "Vérification en cours...");
        const list = Inventories.currentList;
        const { interval } = Inventories.inventoryData;

        const before = {
            total: list.reduce((sum, p) => sum + p.amount, 0),
            gap: list.reduce((sum, p) => sum + (p.verifiedInterval || 0), 0)
        };
        const after = { total: Inventories.totalAmount(list), gap: interval };

        const inventory = list.map(p => {
            const v = Inventories.getVerified(p);
            if (v === "") return { ...p };
            const { finalStock, sales, amount, interval } = Inventories.compute(p);
            return { ...p, finalStock, sales, amount, verifiedStock: Number(v), verifiedInterval: interval };
        });

        const r = await Inventories.saveInventory(inventory);
        if (r.status !== "success") {
            n.error(r.message);
            return r;
        }

        n.success("Vérifié");
        Inventories.build_inventory(true)
        Inventories.build_inventoryHead(true);
        Inventories.build_inventory_datails(true);
        Inventories.showValidadeInventoriePopup(before, after, () => Inventories.confirmInventory(inventory));
        return r;
    }

    static async confirmInventory(inventory) {
        const n = create_notify("Inventaire", "Clôture en cours...");
        const { cash, deposit, cashExpected } = Inventories.inventoryData;

        if (Inventories.categoryId !== "all") {
            const receipt = await ReceiptsCategories.createReceipt(Inventories.categoryId, cashExpected, cash, deposit);
            if (receipt.status !== "success") {
                n.error(receipt.message);
                return false;
            }
        }

        const [inventoryDate] = Inventories.getDates();
        const r = await inventoriesService.closeInventory({
            entrepId: Inventories.entrepId,
            siteId: Inventories.siteId,
            userId: User.userConnected?.userId,
            inventoryDate,
            productIds: inventory.map(p => p.productId)
        });

        if (r.status !== "success") {
            n.error(r.message);
            return false;
        }

        await Historique.createHistorique(
            User.userConnected?.userId,
            AppDate.from,
            "caisse",
            Historique.text.caisse({ 
                sales : Inventories.inventoryData.total, 
                cashed : Inventories.inventoryData.cash, 
                deposit : Inventories.inventoryData.deposit, 
                events : Inventories.inventoryData.events , 
                gap : Inventories.inventoryData.interval, 
                status : "Vérifié & Clôturé"
            })
        );

        n.success(r.message);

        Inventories.build_inventory(true)
        Inventories.build_inventoryHead(true);
        Inventories.build_inventory_datails(true);
        return true;
    }



}