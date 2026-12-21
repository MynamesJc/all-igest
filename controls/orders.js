import { OrderPopup } from "../components/order-popup.js";
import { ReceiptPopup } from "../components/receipt-popup.js";
import { create_rightContent } from "../components/rightcontent.js";
import { ordersService } from "../services/php-services/orders.js";
import { AppDate } from "./app-date.js";
import { LocalStorage } from "./localstorage.js";
import { Payments } from "./payments.js";
import { Products } from "./products.js";
import { Sites } from "./sites.js";



export class Orders {

    static currentCmdId = "";
    static currentOrder = {
        name : "",
        orders : [],
        total : "",
    };
    static orders = [];
    static viewMode = { isNewCmd: true };

    static selectOrder(cmdId = Orders.currentCmdId) {
        const order = Orders.orders.find(o => o.cmdId == cmdId);
        if (!order) return;
        Orders.generateOrderView(order);
    }

    static async createOrders() {
        const user = LocalStorage.connectedUser;
        const company = LocalStorage.company;

        if (!Orders.currentOrder.orders.length) return { status: "error", message: "Commande vide" };

        return ordersService.createOrders(
            user?.userId,
            Orders.currentCmdId,
            company?.entrepId,
            user?.siteId ?? Sites.selectedSiteId,
            Orders.currentOrder
        );
    }

    static async getOrdersList(dateFrom = AppDate.from, dateTo = AppDate.to) {
        const company = LocalStorage.company;
        const r = await ordersService.getOrders(company?.entrepId, Sites.selectedSiteId, dateFrom, dateTo);

        if (r.status !== "success") return [];
        Orders.orders = r.orders;
        return r.orders ?? [];
    }


    static async getOrdersByCmdId(cmdId){
        const r = await ordersService.getOrdersByCmdId(cmdId);

        if (r.status !== "success") return [];
        return r.orders ?? [];
    }


    static async deliverOrders(){
        const user = LocalStorage.connectedUser;
        const company = LocalStorage.company;

        if (!Orders.currentOrder.orders.length) return { status: "error", message: "Commande vide" };

        return ordersService.deliverOrders(
            user?.userId,
            Orders.currentCmdId,
            company?.entrepId,
            user?.siteId ?? Sites.selectedSiteId,
            Orders.currentOrder
        );
    }


    static async receiptCmd(cmdId) {
        return ordersService.receiptCmd(cmdId);
    }
    

    static async getOrdersCount(dateFrom = AppDate.from, dateTo = AppDate.to) {
        const company = LocalStorage.company;
        const r = await ordersService.getOrdersCount(company?.entrepId, Sites.selectedSiteId, dateFrom, dateTo);

        if (r.status !== "success") return 0;
        return r.total;
    }

    // Some UI Fonctions
    static async createOrderDashkit(reload = false) {
        const ordersTotal = format_number(await Orders.getOrdersCount());
        const restTopay   = format_number(await Payments.getRestToPay());
        const cashed      = format_number(await Payments.getCashedAmount());

        const card = (icon, label, value, color, bg, iconBg) => create_simpleCard(
            create_listTitle(
                create_icon(icon, iconBg, `var(--light-color)`),
                create_simple_text(label, "var(--small-size)", "var(--text-light)", "start", "500"),
                create_simple_text(value, "var(--normal-size)", color, "start", "600")
            ),
            { style: `background : ${bg};` }
        );

        const html =  `
            ${card("listview", "Commandes du jour", ordersTotal,  "var(--primary-color)", "var(--light-color)", "var(--primary-color)")}
            ${card("partial-pay", "À encaisser", `${restTopay} XOF`, "var(--warning-color)",  "var(--light-color)", "var(--warning-color)")}
            ${card("collected", "Encaissées", `${cashed} XOF`,  "var(--succes-color)", "var(--light-color)", "var(--succes-color)")}
        `;

        if (reload) {
            document.querySelector(".ipos-dashkit").innerHTML = html;
            return;
        }

        return html;
    }


    static async createOrderListView(reload = false, statut = "live") {
        const items = [["live", "En cours"], ["ended", "Historique"]];
        Orders.orders = await Orders.getOrdersList();
        console.log("orders appellé",Orders.orders )

        const state = { status: statut, search: "" };
        const fmt = n => `${(n ?? 0).toLocaleString("fr-FR")} XOF`;

        const columns = {
            live: [
                { key: "cmdId",      label: "N° CMD" },
                { key: "clientName", label: "Client", render: o => o.clientName || "—" },
                { key: "orderDate",  label: "Date heure", render: o => formatDate(o.orderDate, true) },
                { key: "state",      label: "Statut", render: () => `<span class="status-badge live">En cours</span>` },
                { key: "amount",     label: "Montant", align: "right", render: o => fmt(o.amount) },
                { key: "actions",    label: "Actions", render: () => create_icon_button(get_icon("more-horizontal", 18)) },
            ],
            ended: [
                { key: "cmdId",      label: "N° CMD" },
                { key: "clientName", label: "Client", render: o => o.clientName || "—" },
                { key: "paidAt",     label: "Date heure", render: o => formatDate(o.paidAt || o.orderDate, true) },
                { key: "state",      label: "Statut", render: o => {
                    const partial = Number(o.amountPaid) < Number(o.amount);
                    return `<span class="status-badge ended">${partial ? "Partiel" : "Encaissée"}</span>`;
                } },
                { key: "amount",     label: "Montant", align: "right", render: o => fmt(o.amount) },
                { key: "amountPaid", label: "Encaissé", align: "right", render: o => fmt(o.amountPaid) },
                { key: "restToPay",  label: "Reste à payer", align: "right", render: o => fmt(o.amount - o.amountPaid) },
                { key: "paymentMethod", label: "M. paiement", align: "right", render: o => {
                    const labels = {
                        cash:    `<span class="method cash">Espèces</span>`,
                        deposit: `<span class="method deposit">Dépot</span>`
                    };
                    const methods = o.paymentMethods ?? [];
                    return methods.length ? methods.map(m => labels[m] ?? "—").join(" & ") : "—";
                }},
            ]
        };

        const renderOrders = () => {
            const q = state.search.trim().toLowerCase();
            const list = Orders.orders.filter(o =>
                o.state.toLowerCase() === state.status &&
                `${o.cmdId} ${o.clientName ?? ""}`.toLowerCase().includes(q)
            );

            const container = document.querySelector(".order-list-view");
            if (!container) return;

            container.innerHTML = create_table(columns[state.status], list, {
                className: `orders-table ${state.status}`,
                onRowClick: async (o) => { await Orders.generateOrderView(o); },
                empty: create_default_content(get_icon("search", 40), "Aucune commande", "Aucune commande ne correspond.")
            });
        };

        const html = `
            <div class="head-content">
                <div class="head-left">
                    ${create_scrollable_nav_button(items, (v) => { state.status = v; renderOrders(); }, state.status)}
                </div>
                <div class="head-right">
                    ${create_simple_input("Rechercher une commande", "", (v) => { state.search = v; renderOrders(); })}
                </div>
            </div>
            <div class="body-content-body order-list-view"></div>`;

        Orders.renderOrders = renderOrders;

        if (reload) {
            const body = document.querySelector(".ipos-body");
            if (body) body.innerHTML = html;
            renderOrders();
            return;
        }

        return html;
    }

    
    static async createOrderProductList() {
        const categories = await Products.getOwnerProductsCategories();
        const items = [["all", "Tous"], ...categories.map(c => [c.categoryId, c.libelle])];
        const products = await Products.getOwnerProducts();

        const state = { categoryId: "all", query: "" };

        const normalize = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

        const renderGrid = () => {
            const holder = document.querySelector(".product-list .body-content-body");
            if (!holder) return;

            const q = normalize(state.query);
            const list = products.filter(p =>
                (state.categoryId === "all" || p.categoryId == state.categoryId) &&
                (!q || normalize(p.libelle).includes(q))
            );

            holder.innerHTML = Products.createProductGrid(list, (product) => Orders.appendItem(product));
        };

        return `
            <div class="body-content product-list">
                <div class="head-content">
                    ${create_scrollable_nav_button(items, (value) => {
                        state.categoryId = value;
                        renderGrid();
                    })}
                    ${create_icon_button(
                        get_icon("chevron down", 18),
                        "var(--dark-color)",
                        "transparent",
                        () => Orders.closeProductList(),
                        false,
                        {
                            absolute : true,
                            top : "1rem",
                            right : "1rem"
                        }
                    )}
                </div>
                <div class="subhead-content">
                    ${create_simple_input("Rechercher un produit", "", (value) => {
                        state.query = value;
                        renderGrid();
                    })}
                </div>
                <div class="body-content-body scrollable-content">
                    ${Products.createProductGrid(products, (product) => Orders.appendItem(product))}
                </div>
            </div>
        `;
    }


    static async openProductList() {
        if (document.querySelector(".product-list-overlay")) return;

        const overlay = create_overlay(`
            <div class="body-content product-list">
                ${create_default_content(create_loader(""), "Chargement", "Récupération des produits...")}
            </div>`, true, "center", true);
        overlay.classList.add("product-list-overlay");

        const html = await Orders.createOrderProductList();
        if (!overlay.isConnected) return;

        overlay.querySelector(".overlay-content").innerHTML = html;
    }


    static closeProductList() {
        document.querySelector(".product-list-overlay")?.close();
    }


    static toggleProductList() {
        document.querySelector(".product-list-overlay")
            ? Orders.closeProductList()
            : Orders.openProductList();
    }
 

    static CmdCounter() {
        const counter = document.querySelector(".cmd-counter");
        if (!counter) return;
        if(Orders.currentOrder.orders.reduce((s, i) => s + i.qty, 0) > 0){
            counter.style.visibility = "visible";
        }
        else{
            counter.style.display = "hidden";
        }
        counter.textContent = Orders.currentOrder.orders.reduce((s, i) => s + i.qty, 0);
    }

    
    static generateOrderItems(isDelivred = false, isNewCmd = true) {
        const fmt = n => (n ?? 0).toLocaleString("fr-FR");
        const all = Orders.currentOrder.orders;
        Orders.currentOrder.total = all.reduce((s, i) => s + i.price * i.qty, 0);

        const grouped = {};
        all.filter(i => !!i.delivred === isDelivred).forEach(i => {
            if (grouped[i.productId]) grouped[i.productId].qty += i.qty;
            else grouped[i.productId] = { ...i }; 
        });
        const orders = Object.values(grouped);

        const sectionTotal = orders.reduce((s, i) => s + i.price * i.qty, 0);

        const readOnly = isDelivred;
        const canDeliver = !isDelivred && !isNewCmd;

        const rows = orders.map(i => `
            <tr>
                <td class="item-image"><img src="${i.image}" alt="${i.name}"></td>
                <td class="item-qty">
                    <div class="qty-box">
                        ${readOnly ? "" : `<button class="qty-btn minus" data-action="pop" data-id="${i.productId}">−</button>`}
                        <span>${String(i.qty).padStart(2, "0")}</span>
                        ${readOnly ? "" : `<button class="qty-btn plus" data-action="inc" data-id="${i.productId}">+</button>`}
                    </div>
                </td>
                <td>${fmt(i.price)}</td>
                <td class="item-total">${fmt(i.price * i.qty)} XOF</td>
            </tr>`).join("");

        const footer = canDeliver
            ? `<tr>
                <td colspan="2" class="deliver-cell">${create_simple_button("livrer", "var(--light-color)", "var(--primary-color)", "100%", (e, btn) => Orders.deliverItems(btn))}</td>
                <td>TTC</td>
                <td>${fmt(sectionTotal)} XOF</td>
            </tr>`
            : `<tr><td colspan="3">TTC</td><td>${fmt(sectionTotal)} XOF</td></tr>`;

        return `
            <table class="order-items">
                <thead><tr><th>Article</th><th>Qté</th><th>P. Unit</th><th>Total</th></tr></thead>
                <tbody>${rows}</tbody>
                <tfoot>${footer}</tfoot>
            </table>`;
    }


    static generateOrderSections() {
        const orders = Orders.currentOrder.orders;
        const hasDelivred = orders.some(i => i.delivred);
        const hasPending  = orders.some(i => !i.delivred);

        const currentOrder = Orders.orders.find(o => o.cmdId === Orders.currentCmdId);
        const live = currentOrder.state.toLowerCase() === 'live';

        const title = (t) => create_simple_text(t, "var(--normal-size)", "var(--primary-color)", "start", "600");

        return `
            ${hasDelivred ? `${title("Livrées")}${Orders.generateOrderItems(true, false)}` : ""}
            ${live ? title("En attentes (Nouvelles) ") : ""}
            ${live
                ? (hasPending
                    ? Orders.generateOrderItems(false, false)
                    : create_default_content("", "Rien à livrer", "Ajoutez des produits avec le bouton +."))
                : ""}
        `;
    }


    static refreshItems() {

        const container = document.querySelector(".order-items-container");

        if (container) {
            container.innerHTML = Orders.viewMode.isNewCmd
                ? Orders.generateOrderItems(false, true)
                : Orders.generateOrderSections();
        }
        Orders.CmdCounter();
    }


    static async appendItem(item) {
        const stock = await Products.getProductStock(item.productId);
        console.log("stokage", stock);
        const inCart = Orders.currentOrder.orders
            .filter(i => i.productId == item.productId && !i.delivred)
            .reduce((sum, i) => sum + i.qty, 0);

        if (!stock || stock.finalStock - inCart <= 0) {
            create_notify().warn("Stock insuffisant", `${item.libelle} n'a plus de stock disponible aujourd'hui.`);
            return;
        }

        const found = Orders.currentOrder.orders.find(i => i.productId == item.productId && !i.delivred);
        if (found) found.qty++;
        else Orders.currentOrder.orders.push({
            productId: item.productId,
            name: item.libelle,
            image: item.image,
            price: Number(item.prixUnit) || 0,
            qty: 1,
            delivred: false,
        });
        Orders.refreshItems();
    }


    static popItem(productId) {
        const orders = Orders.currentOrder.orders;
        const found = orders.find(i => i.productId == productId && !i.delivred);
        if (!found) return;
        found.qty--;
        if (found.qty <= 0) orders.splice(orders.indexOf(found), 1);
        Orders.refreshItems();
    }


    static incItem(productId) {
        const found = Orders.currentOrder.orders.find(i => i.productId == productId && !i.delivred);
        if (!found) return;
        found.qty++;
        Orders.refreshItems();
    }

    
    static async generateOrderView(order) {
        const rows = await Orders.getOrdersByCmdId(order.cmdId);

        Orders.viewMode = { isNewCmd: false };
        Orders.currentOrder = {
            name: order.clientName ?? "",
            total: order.amount,
            orders: rows.map(o => ({
                productId: o.productId,
                name: o.name,
                image: o.image,
                price: Number(o.price),
                qty: Number(o.quantity),
                delivred: Number(o.delivredState) === 1,
            }))
        };
        Orders.currentCmdId = order.cmdId;
        
    
        const delivredOrders = Orders.currentOrder.orders.filter(o =>
                o.delivred === true
            );


        const live = order.state === "live";

        const rightcontent = `
            <div class="oders-view an-order">
                <div class="head-content">
                    ${create_listTitle(
                        get_icon("hashtag", 15),
                        create_simple_text(order.clientName ?? "Inconnu", "var(--normal-size)", "var(--dark-color)", "start", "600"),
                        create_simple_text(`CMD N° ${order.cmdId}`, "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        `  
                            <div class="dflex-start-1 ">
                                <div class="dblock-start-1 gap-03">
                                    ${create_simple_text(`TTC ${order.amount} XOF`, "var(--minimal-size)", "var(--dark-color)", "start", "600")}
                                    <span class="status-badge ${live ? "live" : "ended"}">${live ? "En cours" : "Terminée"}</span>
                                </div>
                                ${create_icon_button(
                                    get_icon("more-vertical", 18), "", "", 
                                    (e, btn) => { live ? 
                                        show_dropdown(btn, [
                                            { icon: "edit", text: "Modifier", onclick: (e, btn) => {Orders.deliverItems(btn)} },
                                            { icon: "wallet",     text: "Encaisser",   onclick: () => {OrderPopup.showReceiptCmd(Orders.orders, 'paid', order.cmdId)} } ,
                                            { icon: "printer",   text: "Imprimer la facture",     onclick: () => { ReceiptPopup.showReceipt(order, delivredOrders)}},
                                            { icon: "close",      text: "Quitter",       onclick: () => clear_right_content() },
                                            { icon: "trash",     text: "Supprimer",      onclick: () => console.log("Delete order"), color: "#e5484d" },
                                        ]) 
                                        :
                                        show_dropdown(btn, [
                                            { icon: "printer",   text: "Imprimer la facture",     onclick: () => { ReceiptPopup.showReceipt(order, Orders.currentOrder.orders)}},
                                            { icon: "close",      text: "Quitter",       onclick: () => clear_right_content() },
                                            { icon: "trash",     text: "Supprimer",      onclick: () => console.log("Delete order"), color: "#e5484d" },
                                        ]);
                                    })
                                }
                            </div>
                        `,
                        true
                    )}
                </div>
                <div class="body-content-body scrollable-content" >
                    ${ live ? create_field("Nom du client", create_default_input(order.clientName ?? "", (v) => { Orders.currentOrder.name = v; }, "text", "")) : ""}
                    ${create_listTitle(
                        "",
                        `${create_simple_text("Commandes", "var(--normal-size)", "var(--primary-color)", "start", "600")} <span class="cmd-counter"></span>`,
                        "",
                        "",
                        live ? create_icon_button(get_icon("add", 15), "var(--light-color)", "var(--primary-color)", () => Orders.openProductList()) : ""
                    )}
                    <div class="order-items-container">${Orders.generateOrderSections()}</div>
                </div>
            </div>`;

        const layout_main = document.getElementById("layout-main");
        if (!layout_main.querySelector(".right-content")) {
            layout_main.insertAdjacentHTML("beforeend", create_rightContent(rightcontent));
        } else {
            layout_main.querySelector(".right-content").innerHTML = rightcontent;
        }

        open_right_content();
        Orders.CmdCounter();
    }
    

    static async  createNewOrder(){

        Orders.viewMode = { isNewCmd: true };

        function generateCmdNumber() {
            const d = new Date();
            const p = (n, len = 2) => String(n).padStart(len, "0");

            const date = `${String(d.getFullYear()).slice(2)}${p(d.getMonth() + 1)}${p(d.getDate())}`;
            const time = `${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;

            const seconds = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
            return String(seconds).padStart(5, "0");
        }

        Orders.currentCmdId = generateCmdNumber();
        Orders.currentOrder = {
            name : "",
            orders : []
        };


        const set = (key) => (value) => { 
            Orders.currentOrder.name = value;
         };

        
        const rightcontent  = `
            <div class="oders-view new-order">
                <div class="head-content">
                    ${create_listTitle(
                        get_icon("hashtag", 15),
                        create_simple_text("Nouvelle commande", "var(--normal-size)", "var(--dark-color)", "start", "600"),
                        create_simple_text(`CMD N° ${Orders.currentCmdId}`, "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        "",
                        true
                    )}
                </div>
                <div class="body-content-body scrollable-content">
                    ${create_field("Nom du client", create_default_input("", set("clientName"),    "text", ""))}
                    ${create_listTitle(
                        "",
                        `${create_simple_text("Commandes", "var(--normal-size)", "var(--primary-color)", "start", "600")} <span class="cmd-counter"></span>`,
                        "",
                        "",
                        create_icon_button(
                            get_icon("add", 15),
                            "var(--light-color)",
                            "var(--primary-color)",
                            () => Orders.openProductList()
                        ),
                        
                    )}
                    <div class="order-items-container">
                        ${create_default_content(
                            "", 
                            "Aucun produit ajouté", 
                            "Commencer par ajouter des des produits à cette commande."
                        )}
                    </div>
                    <div class="order-buttons">
                        ${create_simple_button("Annuler", "var(--text-color)", "var(--surface-bg)", "", async () => {await Orders.cancelOrder()} )}
                        ${create_icon_text_button(get_icon("receipt"), "Commander", "var(--light-color)", "var(--primary-color)", "", async () => {await Orders.OrderItems()})}
                    </div>
                </div>
            </div>
        `;

        const layout_main = document.getElementById("layout-main");

        if (!layout_main.querySelector(".right-content")) {
            layout_main.insertAdjacentHTML("beforeend", create_rightContent(rightcontent));
        } else {
            layout_main.querySelector(".right-content").innerHTML = rightcontent;
        }

        open_right_content();

        
    }


    static async cancelOrder(){
        const ok = await create_alert(
            "Abandonner la commande",
            `Voulez-vous vraiment abandonner cette commande ?`,
            "Annuler",
            "Confirmer"
        );
        if (!ok) return;
        clear_right_content();
    }


    static async OrderItems() {
        const order = Orders.currentOrder;
        
        const n = create_notify("Creation de commmade", "Votre commande est en cours de création...", "bottom-right");

        if (!order.orders.length) {
            n.warn("Aucun produit ajouté", "Commencez par ajouter un produit à cette commande.");
            return;
        }

        const o = await Orders.createOrders();
        if (o.status === "error") return n.warn("Erreur", o.message);
        
        const p = await Payments.createPayment(Orders.currentCmdId, Orders.currentOrder.total);
        if (p.status === "error") {
            await ordersService.deleteOrders(Orders.currentCmdId); 
            return n.warn("Paiement échoué", p.message);
        }

        
        order.name = "";
        order.orders = [];
        order.total = 0;
        Orders.refreshItems();
        clear_right_content();

        await Orders.createOrderListView(true);
        await Orders.createOrderDashkit(true);
        return n.success("Succès", "Commande crée avec succès");
    }


    static async deliverItems(btn) {
        console.log("Current Order",JSON.parse(JSON.stringify(Orders.currentOrder)));
        set_button_simulating(btn, true);

        const r = await Orders.deliverOrders();
        if (r.status === "error") return set_button_simulating(btn, false);

        const a = await Payments.modifyPayment(Orders.currentCmdId, Orders.currentOrder.total);
        if (a.status !== "success") return set_button_simulating(btn, false);

        await Orders.createOrderListView(true);
        await Orders.createOrderDashkit(true);   
        Orders.selectOrder();                     
    }

}

document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;

    const { action, id } = btn.dataset;
    if (action === "pop") Orders.popItem(id);
    if (action === "inc") Orders.incItem(id);
    if (action === "deliver") Orders.deliverItems();
});
