const PRODUCTS_API = "/all-Igest/models/php-model/products.php";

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
        console.error(`[products:${body.action}]`, err);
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
        console.error(`[products:${formData.get("action")}]`, err);
        return { status: "error", message: err.message };
    }
}

const toForm = (action, payload) => {
    const fd = new FormData();
    fd.append("action", action);
    Object.entries(payload).forEach(([k, v]) => {
        if (v === undefined || v === null) return;
        if (k === "file") { if (v) fd.append("image", v); return; }
        fd.append(k, v);
    });
    return fd;
};

export const productsService = {

    getOwnerProductsCategories: (entrepId) => call({ action: "getOwnerProductsCategories", entrepId }),
    getOwnerProducts:           (entrepId) => call({ action: "getOwnerProducts", entrepId }),

    createOwnerCategory: (entrepId, category) => call({ action: "createOwnerCategory", entrepId, ...category }),
    updateOwnerCategory: (entrepId, category) => call({ action: "updateOwnerCategory", entrepId, ...category }),

    createOwnerProduct: (entrepId, product) => callForm(toForm("createOwnerProduct", { entrepId, ...product })),
    updateOwnerProduct: (entrepId, product) => callForm(toForm("updateOwnerProduct", { entrepId, ...product })),
    deleteOwnerProduct: (entrepId, productId) => call({ action: "deleteOwnerProduct", entrepId, productId }),

    getProductById: (entrepId, productId) => call({ action: "getProductById", entrepId, productId }),
};