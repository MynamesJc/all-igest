
import { paymentsService } from "../services/php-services/payments.js";
import { LocalStorage } from "./localstorage.js";
import { Sites } from "./sites.js";


export class Payments {

    


    static  async createPayment(cmdId, amount){
        const user = LocalStorage.connectedUser;
        const company = LocalStorage.company;

        const currentSiteId = Sites.selectedSiteId;
        const r = await paymentsService.createPayment(
            cmdId, 
            amount, 
            user?.userId,
            currentSiteId
        );
        if (r.status === "success") return r;
    }


    static  async modifyPayment(cmdId, amount){
        const r = await paymentsService.modifyPayment(
            cmdId, 
            amount
        );
        if (r.status === "success") return r;
    }


    static async receiptCmd(cmdId, amountPaid, note = "", paymentMethod = "cash", paymentState) {
        return paymentsService.receiptCmd(cmdId, amountPaid, note, paymentMethod, paymentState);
    }


    static async getRestToPay(dateFrom = null, dateTo = null) {
        const from = dateFrom || date_iso(new Date());
        const to   = dateTo || null;

        const r = await paymentsService.getRestToPay(Sites.selectedSiteId, from, to);

        if (r.status !== "success") return 0;
        return r.restToPay;
    }


    static async getCashedAmount(dateFrom = null, dateTo = null) {
        const from = dateFrom || date_iso(new Date());
        const to   = dateTo || null;

        const r = await paymentsService.getCashedAmount(Sites.selectedSiteId, from, to);

        if (r.status !== "success") return 0;
        return r.cashed;
    }


    static async getCashierCashed(userId, dateFrom = null, dateTo = null){
        const from = dateFrom || date_iso(new Date());
        const to   = dateTo || null;

        const r = await paymentsService.getCashierCashed(userId, Sites.selectedSiteId, from, to);

        if (r.status !== "success") return 0;
        return r.userCashed;
    }



    // Some UI functions

    static async build_soldeCaisse(reload = false) {
        const cashed = await Payments.getCashedAmount();

        const html = create_listTitle(
            create_icon("pocket", "var(--primary-color)", "var(--light-color)"),
            create_simple_text("Solde caisse", "var(--small-size)", "var(--text-color)", "start", ""),
            create_simple_text(`${format_number(cashed)} XOF`, "var(--normal-size)", "var(--primary-color)", "start", "600"),
            "",
            create_icon_button(get_icon("chevron down"))
        );

        if (reload) {
            const el = document.querySelector(".ipos-solde-caisse");
            if (el) el.innerHTML = html;
            return;
        }

        return `<div class="ipos-solde-caisse">${html}</div>`;
    }

}