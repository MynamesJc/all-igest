
const PRODUCTS_API =  "/all-Igest/models/php-model/products.php";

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

async function callForm(formData) {
    try {
        const res  = await fetch(PRODUCTS_API, { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error("[user:form]", err);
        return { status: "error", message: err.message };
    }
}

export const productsService = {

    getOwnerProductsCategories : (entrepId) => call({ action: "getOwnerProductsCategories", entrepId }),
    getOwnerProducts : (entrepId) => call({ action: "getOwnerProducts", entrepId }),
};