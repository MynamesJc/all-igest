const EVENTS_API = "/all-Igest/models/php-model/events.php";

async function call(body) {
    try {
        const res  = await fetch(EVENTS_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[events:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

async function callForm(formData) {
    try {
        const res  = await fetch(EVENTS_API, { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[events:${formData.get("action")}]`, err);
        return { status: "error", message: err.message };
    }
}

const toForm = (action, payload) => {
    const fd = new FormData();
    fd.append("action", action);
    Object.entries(payload).forEach(([k, v]) => {
        if (v === undefined || v === null) return;
        if (k === "file") { if (v) fd.append("proof", v); return; }
        fd.append(k, v);
    });
    return fd;
};

export const eventsService = {
    create:        (payload) => callForm(toForm("createEvent", payload)),
    update:        (payload) => callForm(toForm("updateEvent", payload)),
    remove:        (payload) => call({ action: "deleteEvent", ...payload }),
    getSiteEvents: (payload) => call({ action: "getSiteEvents", ...payload })
};