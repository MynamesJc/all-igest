
import { paymentsService } from "../services/php-services/payments.js";
import { LocalStorage } from "./localstorage.js";
import { Sites } from "./sites.js";


export class Payments {

    static build_soldeCaisse() {
        return create_listTitle(
            create_icon("pocket", "var(--primary-color)", "var(--light-color)"),
            create_simple_text("Solde caisse", "var(--small-size)", "var(--text-color)", "start", ""),
            create_simple_text("90 200 XOF", "var(--normal-size)", "var(--primary-color)", "start", "600"),
            "",
            create_icon_button(get_icon("chevron down"))
        );
    }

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
}