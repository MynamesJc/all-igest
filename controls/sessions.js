import { sessionsService } from "../services/php-services/sessions.js";

export class Sessions {
    constructor({ sessionId = null, state = "",  userId = "", userState = "" } = {}) {
        this.sessionId = sessionId;
        this.state     = state;
        this.userId    = userId;
        this.userState = userState;
    }

    static async login(authcode) {
        const r = await sessionsService.login(authcode);
        if (r.status === "success" && r.session) r.session = new Sessions(r.session);
        return r;
    }


    static async getUserSession(userId){
        const r = await sessionsService.getUserSession(userId);
        if (r.status === "success" && r.session) return r.session;
    }

    async disconnexion() {
        // à faire
    }

    async create() {
        const r = await sessionsService.createSession(this.userId);
        if (r.status === "success" && r.sessionId) this.sessionId = r.sessionId;
        return r;
    }
}