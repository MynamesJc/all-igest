const USERS_API =  "/all-Igest/models/php-model/user.php";

async function call(body) {
    try {
        const res  = await fetch(USERS_API, {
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
        const res  = await fetch(USERS_API, { method: "POST", body: formData });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Erreur serveur");
        return data;
    } catch (err) {
        console.error("[user:form]", err);
        return { status: "error", message: err.message };
    }
}

export const userService = {
    checkUpUserByEmail: (email) => call({ action: "checkupUserByEmail", email }),
    createOwner:    ()  => call({ action: "createOwner" }),
    getUser:(userId)  => call({ action: "getUser" , userId}),
    getOwnerUsers : (ownerId) => call({ action: "getOwnerUsers" , ownerId}),
    countOwnerUsers : (ownerId) => call({ action: "countOwnerUsers" , ownerId}),
    createOwnerMember: (member) => {
        const fd = new FormData();
        fd.append("action", "createOwnerMember");
        Object.entries(member).forEach(([key, value]) => {
            if (value !== null && value !== undefined) fd.append(key, value);
        });
        return callForm(fd);
    },
    updateOwnerMember: (member) => {
        const fd = new FormData();
        fd.append("action", "updateOwnerMember");
        Object.entries(member).forEach(([key, value]) => {
            if (value !== null && value !== undefined) fd.append(key, value);
        });
        return callForm(fd);
    },
    deleteOwnerMember: (userId, ownerId) => call({ action: "deleteOwnerMember", userId, ownerId }),
    assignMemberToSite: (userId, siteId) => call({ action: "assignMemberToSite", userId, siteId }),
};