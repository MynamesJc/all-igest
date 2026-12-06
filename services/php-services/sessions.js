const SESSIONS_API = "/all-Igest/models/php-model/sessions.php";

async function call(body) {
    try {
        const res  = await fetch(SESSIONS_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[session:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const sessionsService = {
    createSession: (userId)         => call({ action: "createSession", userId }),
    login: (authcode) => call({ action: "login", authcode }),
    getUserSession: (userId) => call({ action: "getUserSession", userId }),
};