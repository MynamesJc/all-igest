const SITES_API = "/all-Igest/models/php-model/sites.php";

async function call(body) {
    try {
        const res  = await fetch(SITES_API, {
            method:      "POST",
            credentials: "include",
            headers:     { "Content-Type": "application/json" },
            body:        JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[site:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

async function callForm(formData) {
    try {
        const res  = await fetch(SITES_API, {
            method:      "POST",
            credentials: "include",
            body:        formData
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error("[site:form]", err);
        return { status: "error", message: err.message };
    }
}

const toFormData = (action, site) => {
    const fd = new FormData();
    fd.append("action", action);
    Object.entries(site).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        if (value instanceof FileList) {
            if (value[0]) fd.append("image", value[0]);
            return;
        }
        if (value instanceof File) {
            fd.append("image", value);
            return;
        }
        fd.append(key, value);
    });
    return fd;
};

export const siteService = {
    getOwnerSites:   ()       => call({ action: "getOwnerSites" }),
    createOwnerSite: (site)   => callForm(toFormData("createOwnerSite", site)),
    updateOwnerSite: (site)   => callForm(toFormData("updateOwnerSite", site)),
    deleteOwnerSite: (siteId) => call({ action: "deleteOwnerSite", siteId }),
};