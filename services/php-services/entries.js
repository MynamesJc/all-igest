const ENTRIES_API = "/all-Igest/models/php-model/entries.php";

async function call(body) {
    try {
        const res  = await fetch(ENTRIES_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[entries:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const entriesService = {
    create:       (payload) => call({ action: "createEntry", ...payload }),
    update:       (payload) => call({ action: "updateEntry", ...payload }),
    remove:       (payload) => call({ action: "deleteEntry", ...payload }),
    getByProduct: (payload) => call({ action: "getEntryByProductId", ...payload }),
    deliver:      (payload) => call({ action: "deliverEntry", ...payload }),
    undeliver:    (payload) => call({ action: "undeliverEntry", ...payload })
};