


const PRODUCTS_API =  "/all-Igest/models/php-model/orders.php";

async function call(body) {
    try {
        const res  = await fetch(PRODUCTS_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[user:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}



export const ordersService = {

    createOrders : (userId, cmdId, entrepId, siteId, order) => call({
        action: "createOrders",
        userId, cmdId, entrepId, siteId,
        clientName: order.name || null,
        items: order.orders.map(i => ({ productId: i.productId, qty: i.qty }))
    }),

    deliverOrders : (userId, cmdId, entrepId, siteId, order) => call({
        action: "deliverOrders",
        userId, cmdId, entrepId, siteId,
        clientName: order.name || null,
        items: order.orders.map(i => ({ productId: i.productId, qty: i.qty }))
    }),

    deleteOrders : (cmdId) => call({ action: "deleteOrders", cmdId }),

    getOrders : (entrepId, siteId, dateFrom, dateTo) => call({
        action: "getOrders", 
        entrepId, 
        siteId, 
        dateFrom, 
        dateTo 
    }),

    getOrdersCount : (entrepId, siteId, dateFrom, dateTo) => call({
        action: "getOrdersCount", 
        entrepId, 
        siteId, 
        dateFrom, 
        dateTo 
    }),

    getOrdersByCmdId : (cmdId) => call({
        action: "getOrdersByCmdId", 
        cmdId 
    }),

    receiptCmd : (cmdId) => call({ action: "receiptCmd", cmdId }),
};