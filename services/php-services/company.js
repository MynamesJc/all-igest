const COMPANY_API = "/all-Igest/models/php-model/company.php";

async function parse(res) {
    const text = await res.text();
    try { return JSON.parse(text); }
    catch { throw new Error(`Réponse non JSON (${res.status}) : ${text.slice(0, 200)}`); }
}

async function call(body) {
    try {
        const res  = await fetch(COMPANY_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await parse(res);
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[company:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}


async function callForm(formData) {
    try {
        const res  = await fetch(COMPANY_API, { method: "POST", body: formData });
        const data = await parse(res);
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error("[company:createCompany]", err);
        return { status: "error", message: err.message };
    }
}

export const companyService = {
    checkUpCompanyByEmail: (email) => call({ action: "checkupCompanyByEmail", email }),

    createCompany: (company, logoFile = null) => {
        const fd = new FormData();
        fd.append("action", "createCompany");
        Object.entries(company).forEach(([k, v]) => {
            if (v !== null && v !== undefined) fd.append(k, v);
        });
        if (logoFile) fd.append("logo", logoFile);
        return callForm(fd);
    },

    getCompanyByOwnerId : (ownerId) => call({ action: "getCompanyByOwnerId", ownerId }),
};