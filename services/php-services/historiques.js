
const HISTORIQUE_API = "/all-Igest/models/php-model/historiques.php";

async function call(body) {
    try {
        const res  = await fetch(HISTORIQUE_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[historique:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const historiqueService = {
    create:  (payload) => call({ action: "createHistorique", ...payload }),
    getSite: (payload) => call({ action: "getSiteHistorique", ...payload }),
    getUser: (payload) => call({ action: "getUserHistorique", ...payload })
};