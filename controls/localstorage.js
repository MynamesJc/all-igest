export class LocalStorage {
    static #KEYS = {
        user:    "aigest_user",
        company: "aigest_company",
        session: "aigest_session"
    };

    static connectedUser = LocalStorage.getUser();
    static company = LocalStorage.getCompany();
    


    static #set(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); }
        catch (err) { console.error(`[LocalStorage:set ${key}]`, err); }
    }

    static #get(key) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            console.error(`[LocalStorage:get ${key}]`, err);
            return null;
        }
    }

    // Setters
    static setUser(user) {
        if (!user) return;
        LocalStorage.#set(LocalStorage.#KEYS.user, {
            userId:      user.userId,
            ownerId:     user.ownerId,
            userProfile: user.userProfile,
            userName:    user.userName,
            picture:     user.picture,
            adresse:     user.adresse,
            Tel:         user.Tel,
            email:       user.email,
            siteId:      user.siteId
        });
    }

    static setCompany(company) {
        if (!company) return;
        LocalStorage.#set(LocalStorage.#KEYS.company, {
            entrepId: company.entrepId,
            ownerId:  company.ownerId,
            logoUrl:  company.logoUrl,
            ifu:      company.ifu,
            name:     company.name,
            adresse:  company.adresse,
            tel:      company.tel,
            email:    company.email
        });
    }


    static setSession(session) {
        if (!session) return;
        LocalStorage.#set(LocalStorage.#KEYS.session, {
            sessionId:  session.sessionId,
            userId:     session.userId,
            state:      session.state,
            created_at: session.created_at
        });
    }

    // Getters
    static getUser()    { return LocalStorage.#get(LocalStorage.#KEYS.user); }
    static getCompany() { return LocalStorage.#get(LocalStorage.#KEYS.company); }
    static getSession() { return LocalStorage.#get(LocalStorage.#KEYS.session); }

    // Utilitaires
    static isLoggedIn() {
        return LocalStorage.getSession()?.state === "live";
    }

    static clear() {
        Object.values(LocalStorage.#KEYS).forEach(k => localStorage.removeItem(k));
    }
}