
import { Historique } from "../controls/historiques.js";
import { Orders } from "../controls/orders.js";
import { Payments } from "../controls/payments.js";
import { User } from "../controls/users.js";

export class OrderPopup{

    static showReceiptCmd(tables = [], typeReceipt = "paid", defaultCmd = "") {

        console.log("tables cmd", tables);

        const allCmd = tables.filter(o =>
            (o.state.toLowerCase() === 'ended' && o.paymentState === 'partial') ||( o.state.toLowerCase() === 'live' && o.paymentState === 'unpaid')
        );

        const isEndPartialy  = (cmdId) =>{
           return allCmd.find(o =>
            (o.cmdId === cmdId && o.state.toLowerCase() === 'ended' && o.paymentState === 'partial'))
        }   

        const fmt = n => (n ?? 0).toLocaleString("fr-FR");
        const typesReceipt = [["paid", "Totalité"], ["partial", "Partiel"]];
        const methods = [["cash", "Espèces"], ["deposit", "Dépôt"]];

        const data = {
            cmdId: defaultCmd || "",
            typeReceipt: typeReceipt || "paid",
            paymentMethod: "cash",
            amount: ""
        };

        let ov;
        const close = () => ov.close();

        const current = () => allCmd.find(t => t.cmdId === data.cmdId);
     
        const rest = () => {
            const t = current();
            return t ? Math.max(0, (t.amount ?? 0) - (t.amountPaid ?? 0)) : 0;
        };

        const refresh = () => {
            const input = ov.querySelector(".cash-amount input");
            const full = data.typeReceipt === "paid";

            if (full) data.amount = rest() || "";
            input.value = data.amount;
            input.disabled = full;

            ov.querySelector(".cash-subtitle").textContent = `CMD N° ${data.cmdId || "—"}`;
            ov.querySelector(".cash-rest b").textContent = `${fmt(Math.max(0, rest() - (Number(data.amount) || 0)))} XOF`;
        };

        const onTable = (v) => { data.cmdId = v; refresh(); };
        const onType = (v) => { data.typeReceipt = v; refresh(); };
        const onMethod = (v) => { data.paymentMethod = v; };
        const onAmount = (v) => {
            const max = rest();
            let value = Math.floor(Number(v) || 0);

            if (value < 0) value = 0;
            if (value > max) {
                value = max;
                ov.querySelector(".cash-amount input").value = max;
                create_notify().warn("Montant limité", `Le reste à payer est de ${fmt(max)} XOF.`);
            }

            data.amount = value;
            refresh();
        };

        const submit = async () => {
            const amount = Number(data.amount);
            if (!data.cmdId || !amount || !data.paymentMethod)
                return create_notify().warn("Attention !", "Sélectionnez une table, un mode de paiement et saisissez un montant.");
            if (amount > rest())
                return create_notify().warn("Montant trop élevé", `Le reste à payer est de ${fmt(rest())} XOF.`);

            const n = create_notify("Encaissement en cours", "Veuillez patienter...");

            const left = rest() - amount;
            const state = left > 0 ? "partial" : "paid";
            const note = `Reste à payer : ${fmt(left)} XOF`;

            const [o, p] = await Promise.all([ 
                Orders.receiptCmd(data.cmdId),
                Payments.receiptCmd(data.cmdId, amount, note, data.paymentMethod, state),
                !isEndPartialy(data.cmdId) ? Historique.createHistorique(
                    undefined,
                    date_iso(new Date()),
                    "commande",
                    Historique.text.commande({ cmdId : data.cmdId, client: current().clientName , agent: Historique.who(), total: current().amount, paid: amount })
                ) : "",
                isEndPartialy(data.cmdId) 
                ? Historique.createHistorique(
                    undefined,
                    current().orderDate,
                    "regularisation",
                    Historique.text.regularisation({
                        orderDate: current().orderDate,
                        cmdId: current().cmdId,
                        paid: amount,
                        rest: rest,
                        total: current().amount
                    }) + ` · par ${Historique.who()}`
                ) : ""
            ]);

            if (p.status === "error") return n.error("Échec", p.message);
            if (o.status === "error") return n.error("Échec", o.message);

            n.success("Encaissé", `${fmt(amount)} XOF encaissés sur la commande N° ${data.cmdId}.`);
            await Orders.createOrderListView(true, "ended");
            await Orders.createOrderDashkit(true);
            await Payments.build_soldeCaisse(true);
            await User.build_ownerCashierList(true);
            Orders.selectOrder(data.cmdId);
            close();
        };

        const content = `
            <div class="cash-popup popup">

                <div class="popup-header">
                    ${create_listTitle(
                        get_icon("receipt"),
                        create_simple_text("Encaissement", "1.1rem", "var(--dark-color)", "start", "600"),
                        `<span class="cash-subtitle"></span>`,
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)
                    )}
                </div>

                <div class="popup-body cash-body">
                    ${create_field("Sélectionner une table",
                        create_select_input("Aucune table sélectionnée",
                            allCmd.map(t => [t.cmdId, `CMD N° ${t.cmdId}`]), onTable, data.cmdId))}

                    ${create_field("Sélectionner le type d'encaissement",
                        create_select_input("Aucun type sélectionné", typesReceipt, onType, data.typeReceipt))}

                    ${create_field("Mode de paiement",
                        create_select_input("Aucun mode sélectionné", methods, onMethod, data.paymentMethod))}

                    
                    ${create_field("Montant",
                        `<div class="cash-amount dflex-start-1">
                            ${create_default_input("0", onAmount, "number", "", "")}
                            <span>XOF</span>
                        </div>`)}

                    <p class="cash-rest">Reste à payer : <b>0 XOF</b></p>
                </div>

                <div class="popup-footer">
                    ${create_icon_text_button(get_icon("wallet", 16), "Encaisser la facture", "var(--light-color)", "var(--primary-color)", "100%", submit)}
                </div>

            </div>
        `;

        ov = create_overlay(content, true, "center");
        refresh();
        return ov;
    }
   
    static async showDeleteOrder(order) {
        const ok = await create_alert(
            "Supprimer cette commande ?",
            `La commande N° ${order.cmdId} sera définitivement supprimé.`,
            "Annuler",
            "Supprimer"
        );
        if (!ok) return;

        const n = create_notify("Suppression en cours", "Veuillez patienter...");

        try {
            await Orders.deleteOrder(order.cmdId)
            n.success("Commande supprimée", `La commande N° ${order.cmdId} a bien été supprimé.`);
            await Orders.createOrderListView(true);

        } catch (err) {
            console.error(err);
            n.error("Échec", err.message || "La suppression a échoué.");
        }
    }

}


