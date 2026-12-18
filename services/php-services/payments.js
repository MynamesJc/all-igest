
const PAYMENTS_API = "/all-Igest/models/php-model/payments.php";

async function call(body) {
    try {
        const res  = await fetch(PAYMENTS_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[payments:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const paymentsService = {
    getRestToPay : (siteId, dateFrom, dateTo) => call({
        action: "getRestToPay",
        siteId,
        dateFrom,
        dateTo
    }),

    getCashedAmount : (siteId, dateFrom, dateTo) => call({
        action: "getCashedAmount",
        siteId,
        dateFrom,
        dateTo
    }),

    getCashierCashed : (userId, siteId, dateFrom, dateTo) => call({
        action: "getCashierCashed",
        siteId,
        userId,
        dateFrom,
        dateTo
    }),

    createPayment : (cmdId, amount, userId, siteId) =>
        call({ action: "createPayment", cmdId, amount, userId, siteId }),

    modifyPayment : (cmdId, amount) =>
        call({ action: "modifyPayment", cmdId, amount}),

    receiptCmd : (cmdId, amountPaid, note, paymentMethod, paymentState) =>
        call({ action: "receiptCmd", cmdId, amountPaid, note, paymentMethod, paymentState }),
    
};