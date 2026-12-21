import { create_leftContent } from "../../components/leftcontent.js";
import { OrderPopup } from "../../components/order-popup.js";

import { Orders } from "../../controls/orders.js";
import { Payments } from "../../controls/payments.js";
import { User } from "../../controls/users.js";



export class IposUI{

    static reloadToken = 0;


    static async build_iposContent(reload = false) {
        const container = document.getElementById("layout-main");

        if (!reload && document.querySelector(".ipos-left-content")) return;

        if (!reload) {
            container.innerHTML = `
                ${create_leftContent(`${create_default_content(create_loader(""), "Chargement", "Récupération des données")}`)}
            `;
        }

        const current = ++IposUI.reloadToken;

        const [cashiers, solde, dashkit, list] = await Promise.all([
            User.build_ownerCashierList(),
            Payments.build_soldeCaisse(),
            Orders.createOrderDashkit(),
            Orders.createOrderListView()
        ]);

        if (current !== IposUI.reloadToken) return;

        const inner = `
            <div class="ipos-header ">
                ${create_listTitle(
                    "",
                    create_simple_text("IPOS", "var(--marge-size)", "var(--primary-color)", "start", "600"),
                    create_simple_text("Commandes & Encaissements", "var(--normal-size)", "var(--text-color)", "start", "")
                )}
                <div class="ipos-header-right">
                    ${cashiers}
                    <span class="ipos-divider"></span>
                    ${solde}
                </div>
            </div>
            <div class="ipos-dashkit">${dashkit}</div>
            <div class="ipos-body">${list}</div>
        `;

        if (reload) {
            const el = document.querySelector(".ipos-left-content");
            if (el) el.innerHTML = inner;
            Orders.renderOrders?.();
            return;
        }

        container.innerHTML = `
            ${create_leftContent(`<div class="background-div ipos-left-content scrollable-content">${inner}</div>`)}
        `;

        Orders.renderOrders?.();
        open_right_content();
        close_right_content();
    }
    
    static build_iposOptions() {
        const container = document.getElementById("layout-right");
        container.innerHTML = `
            ${create_icon_button(get_icon("partial-pay"), "var(--text-light)", "", () =>  {OrderPopup.showReceiptCmd(Orders.orders, 'partial')})}

            ${create_icon_button(get_icon("add"), "var(--text-light)", "", async ()  => Orders.createNewOrder())}
        `;
    }
}

