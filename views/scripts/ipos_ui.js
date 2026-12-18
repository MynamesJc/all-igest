import { create_leftContent } from "../../components/leftcontent.js";
import { OrderPopup } from "../../components/order-popup.js";
import { create_rightContent } from "../../components/rightcontent.js";

import { Orders } from "../../controls/orders.js";
import { Payments } from "../../controls/payments.js";
import { Products } from "../../controls/products.js";
import { User } from "../../controls/users.js";



export class IposUI{


    
    static async build_iposContent() {
        const container = document.getElementById("layout-main");

        if(document.querySelector(".ipos-left-content")) return;

        container.innerHTML = `
            ${create_leftContent(`${create_default_content(create_loader(""), "Chargement", "Récupération des données")}`)}
        `;

        const left_html = `
            <div class="background-div ipos-left-content scrollable-content">
                
                <div class="ipos-header ">
                    ${create_listTitle(
                        "",
                        create_simple_text("IPOS", "var(--marge-size)", "var(--primary-color)", "start", "600"),
                        create_simple_text("Commandes & Encaissements", "var(--normal-size)", "var(--text-color)", "start", "")
                    )}
                    <div class="ipos-header-right">
                        ${await  User.build_ownerCashierList()}
                        <span class="ipos-divider"></span>
                        ${await Payments.build_soldeCaisse()}
                    </div>
                </div>
                <div class="ipos-dashkit">
                    ${await Orders.createOrderDashkit()}
                </div>
             
                <div class="ipos-body">
                    ${await Orders.createOrderListView()}
                </div>
                
            </div>

        `;

        container.innerHTML = `
            ${create_leftContent(left_html)}
        `;
        console.log("hi1")
        open_right_content();
        console.log("hi2")
        close_right_content();
        console.log("hi3")
    }

    static build_iposOptions() {
        const container = document.getElementById("layout-right");
        container.innerHTML = `
            ${create_icon_button(get_icon("partial-pay"), "var(--text-light)", "", () =>  {OrderPopup.showReceiptCmd(Orders.orders, 'partial')})}

            ${create_icon_button(get_icon("add"), "var(--text-light)", "", async ()  => Orders.createNewOrder())}
        `;
    }
}

