
const ACTIVITIES_API = "/all-Igest/models/php-model/activities.php";

async function call(body) {
    try {
        const res  = await fetch(ACTIVITIES_API, {
            method:  "POST",
            headers: { "Content-Type": "application/json" },
            body:    JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error(`[activities:${body.action}]`, err);
        return { status: "error", message: err.message };
    }
}

export const activitiesService = {
    getSiteActivities: (siteId, dateFrom, dateTo) =>
        call({ action: "getSiteActivities", siteId, dateFrom, dateTo }),

    getUserActivities: (siteId, userId, dateFrom, dateTo) =>
        call({ action: "getUserActivities", siteId, userId, dateFrom, dateTo })
};