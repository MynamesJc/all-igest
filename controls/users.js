


import { userService } from "../services/php-services/users.js";
import { LocalStorage } from "./localstorage.js";
import { Sessions } from "./sessions.js";
import { register_memberTable } from "../global-scripts/listeners.js";
import { ImemberUI } from "../views/scripts/imember_ui.js";
import { Sites } from "./sites.js";




export class User {
    constructor({ userId = null, ownerId = "", userProfile = "", role = "",  picture = "", userName = "", adresse = "", Tel = "", email = "", siteId = null } = {}) {
        this.userId      = userId;
        this.ownerId     = ownerId;
        this.userProfile = userProfile;
        this.role        = role;
        this.picture     = picture;
        this.userName    = userName;
        this.adresse     = adresse;
        this.Tel         = Tel;
        this.email       = email;
        this.siteId      = siteId;
    }

    toJSON() {
        return {
            userId :            this.userId,
            ownerId :           this.ownerId,
            userProfile :       this.userProfile,
            role :              this.role,
            picture :           this.picture,
            userName :          this.userName,
            adresse :           this.adresse,
            Tel :               this.Tel,
            email :             this.email,
            siteId :            this.siteId,
        };
    }

    static get userConnected() { return LocalStorage.getUser(); }
    static get company()       { return LocalStorage.getCompany(); }
    static defaultOwnerMember = {}
    static ownerUser = null;
    static get owner() { return User.ownerUser; }

    

    static async checkUpUserByEmail(email) {
        const r = await userService.checkUpUserByEmail(email);
        if (r.status === "success" && r.user) r.user = new User(r.user);
        return r;
    }


    async createOwner() {
        const r = await userService.createOwner();
        if (r.status === "success") this.userId = r.userId;
        return r;
    }

    static async assignMemberToSite(userId, siteId) {
        const r = await userService.assignMemberToSite(userId, siteId);
        if (r.status !== "success") throw new Error(r.message || "Affectation impossible");
        return r;
    }

    /*static async countOwnerUsers(){
        const r = await userService.countOwnerUsers(userConnected.ownerId);
        if(r.status === "success") return r.ownerUsersCount;
    }*/


    static async createOwnerMember(data) {
        const r = await userService.createOwnerMember({
            ...data,
            ownerId: User.userConnected?.ownerId
        });
        if (r.status !== "success") throw new Error(r.message || "Création impossible");
        return r;
    }

    static async updateOwnerMember(data) {
        const r = await userService.updateOwnerMember({
            ...data,
            ownerId: User.userConnected?.ownerId
        });
        if (r.status !== "success") throw new Error(r.message || "Modification impossible");
        return r;
    }

    static async deleteOwnerMember(userId) {
        const r = await userService.deleteOwnerMember(userId, User.userConnected?.ownerId);
        if (r.status !== "success") throw new Error(r.message || "Suppression impossible");
        return r;
    }

    static async getUser(userId){
        const r = await userService.getUser(userId);
        if (r.status === "success") r.user = new User(r.user);
        return r;
    }

    static async getOwnerUsers(){
        const r = await userService.getOwnerUsers(this.userConnected.ownerId);
        console.log("members", r);
        if(r.status === "success") return r.ownerUsers;
    }

    static async countOwnerUsers() {
        const ownerUsers = await this.getOwnerUsers();
        if (!ownerUsers?.length) return { connectedCount: [], disconnectedCount: [], total: 0 };

        const results = await Promise.all(
            ownerUsers.map(async user => ({
                user,
                session: await Sessions.getUserSession(user.userId)
            }))
        );

        const connectedCount = results
            .filter(r => r.session?.userStatut === "connected")
            .map(r => r.user);

        const disconnectedCount = results
            .filter(r => r.session?.userStatut !== "connected")
            .map(r => r.user);

        return { connectedCount, disconnectedCount, total: ownerUsers.length };
    }



    // Some ui methodes

    static createUserProfile(){

        const userConnected = this.userConnected;
        const company = this.company;

        const userInitial = (userConnected?.userName || "").trim().charAt(0).toUpperCase();
        const companyInitial = (company?.name || "").trim().charAt(0).toUpperCase();

        if (userConnected?.picture) {
            return `
                <div class="profile lg">
                    <img src="${userConnected.picture}" alt="${userConnected.userName || ""}">
                </div>
            `;
        }

        return `<div class="profile lg">${userInitial || companyInitial}</div>`;
    }


    static createMemberProfile(img, name){

        return `
            <div class="profile lg">
                <img src="${img}" alt="${name}">
            </div>
        `;
    }


    static async createUserDashkit() {

        try{
            const { connectedCount, disconnectedCount, total } = await this.countOwnerUsers();

            let html =  `
                ${create_simpleCard(
                    `
                        ${create_listTitle(
                            create_icon("member","var(--primary-color)", "var(--light-color)"),
                            create_simple_text("Membres",  "var(--small-size)",  "var(--text-light)","start", "500", ),
                            create_simple_text(`${total.toString()}`,  "var(--middle-size)",  "var(--primary-color)","start", "700", ),
                        )}
                    `,
                    {style : `background : var(--surface-bg-light);`}
                )}
                ${create_simpleCard(
                    `
                        ${create_listTitle(
                            create_icon("online", "var(--succes-color)", "var(--light-color)"),
                            create_simple_text("En ligne",  "var(--small-size)",  "var(--text-light)","start", "500", ),
                            create_simple_text(String(connectedCount.length).padStart(2, "0") ,  "var(--middle-size)",  "var(--succes-color)","start", "700", ),
                        )}
                    `,
                    {style : `background : var(--succes-bg);`}
                )}
                ${create_simpleCard(
                    `
                        ${create_listTitle(
                            create_icon("offline", "var(--warning-color)", "var(--light-color)" ),
                            create_simple_text("H. Ligne",  "var(--small-size)",  "var(--text-light)","start", "500", ),
                            create_simple_text(String(disconnectedCount.length).padStart(2, "0"),  "var(--middle-size)",  "var(--warning-color)","start", "700", ),
                        )}
                    `,
                    {style : `background : var(--warning-bg);`}
                )}
            `;

            return html;

        }catch{
            //
        }

    }




    static memberFilter = { level: "all", query: "" };
    static ownerMembers = [];

    static setMemberFilter(patch = {}) {
        User.memberFilter = { ...User.memberFilter, ...patch };
    }

    static resetMemberFilter() {
        User.memberFilter = { level: "all", query: "" };
    }

    static async loadOwnerMembers() {
        const users = (await User.getOwnerUsers()) || [];
        const sessions = await Promise.all(users.map(u => Sessions.getUserSession(u.userId)));
        User.ownerMembers = users.map((u, i) => ({ ...u, session: sessions[i] }));
        User.defaultOwnerMember = User.ownerMembers[0] || null;

        const r = await User.getUser(User.userConnected?.ownerId);
        User.ownerUser = r.status === "success" ? r.user : null;
        console.log("owner", User.ownerUser);
    }

    static getFilteredMembers() {
        const norm = (s = "") => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
        const { level, query } = User.memberFilter;
        const q = norm(query.trim());

        return User.ownerMembers.filter(m => {
            const okLevel = level === "all" || (m.userProfile || "").toUpperCase() === level;
            const okQuery = !q || [m.userName, m.role, m.email].some(v => norm(v).includes(q));
            return okLevel && okQuery;
        });
    }

    
    static async createOwnerUserList(listener = () => {}, reload = true) {
        if (reload) await User.loadOwnerMembers();

        if (!User.ownerMembers.length) {
            return create_default_content(
                `<div class="crop-image">
                    <img src="../assets/images/defaultpersonnalInfo.png" alt="">
                </div>`,
                "Aucun membre",
                "Ajoutez un membre à votre personnel avec le bouton +."
            );
        }

        const members = User.getFilteredMembers();

        if (!members.length) {
            return create_default_content(
                get_icon("search", 40),
                "Aucun résultat",
                "Aucun membre ne correspond à votre recherche ou à ce niveau."
            );
        }

        const lastLogin = (m) => {
            const last = m.session?.updated_at;
            return last
                ? new Date(last.replace(" ", "T")).toLocaleString("fr-FR", {
                    day: "2-digit", month: "short", year: "numeric",
                    hour: "2-digit", minute: "2-digit"
                })
                : "—";
        };

        const avatar = (m) => m.picture
            ? `<div class="profile md"><img src="${m.picture}" alt="${m.userName}"></div>`
            : `<div class="profile md">${(m.userName || "").charAt(0).toUpperCase()}</div>`;

        return create_table(
            [
                { key: "picture",     label: "Photo",              render: avatar },
                { key: "userName",    label: "Nom complet",        render: m => m.userName || "Aucun nom" },
                { key: "role",        label: "Rôle",               render: m => m.role || "Aucun role" },
                { key: "lastLogin",   label: "Dernière connexion", render: lastLogin },
                { key: "userProfile", label: "Niveau",             render: m => `<span class="level-badge level-${(m.userProfile || "").toLowerCase()}">${m.userProfile || "-"}</span>` },
                { key: "status",      label: "Statut",             render: m => {
                    const online = m.session?.userStatut === "connected";
                    return `<span class="status-badge ${online ? "online" : "offline"}">${online ? "En ligne" : "Hors ligne"}</span>`;
                } },
                { key: "siteName",    label: "Site",               render: m => m.siteName ?? "Non affecté" },
            ],
            members,
            { className: "members-table", rowId: "userId", onRowClick: (m) => listener(m) }
        );
    }


    static async getSiteMembers(siteId) {
            if (!User.ownerMembers.length) await User.loadOwnerMembers();
            return User.ownerMembers.filter(m => siteId && String(m.siteId) === String(siteId));
    }


    static async createSiteMembersList(siteId) {
        const members = await User.getSiteMembers(siteId);

        if (!members.length) {
            return create_default_content(
                get_icon("users", 40),
                "Aucun membre",
                "Aucun membre n'est affecté à ce site."
            );
        }

        const cards = members.map(m => {
            const online = m.session?.userStatut === "connected";

            const avatar = `
                <div class="profile lg">
                    ${m.picture
                        ? `<img src="${m.picture}" alt="${m.userName}">`
                        : `<span>${(m.userName || "?").charAt(0).toUpperCase()}</span>`}
                </div>
            `;

            const roleChip = `<span class="level-chip level-${(m.userProfile || "").toLowerCase()}">${m.role || "—"}</span>`;
            const status = `<span style="font-size : var(--small-size);" class=" ${online ? "user-online" : "user-offline"}">${online ? "En ligne" : "Hors ligne"}</span>`;

            return create_simpleCard(
                create_listTitle(
                    avatar,                
                    m.userName || "Nom non renseigné",     
                    roleChip,              
                    status,                
                    create_icon_button(get_icon("more-vertical", 16), "var(--text-color)", "", () => {ImemberUI.renderMemberInfos(m);  if (is_compact()) open_right_content();} )         
                )
            );
        }).join("");


        return `<div class="site-members-grid">${cards}</div>`;
    }


    static async  build_ownerCashierList() {
        await User.loadOwnerMembers();

        const site = Sites.selectedSite;
        if (!site) return "";

        const owner = User.owner;  
        const cashiers = User.ownerMembers.filter(m => m.siteId === site.siteId && m.userProfile === "C");
        if (owner && !cashiers.some(c => c.userId === owner.userId)) cashiers.unshift(owner);
        if (!cashiers.length) return "";


        const connected = cashiers.find(c => c.userId === User.userConnected?.userId) || cashiers[0];
        const others    = cashiers.filter(c => c !== connected);

        const label = (i) => cashiers.length > 1 ? `Caissier ${String.fromCharCode(65 + i)}` : "Caissier";

        const stack = `
            <div class="caissier-stack">
                ${others.map(c => `<div class="caissier-avatar">${User.createMemberProfile(c.picture ?? User.company?.logoUrl, c.userName ?? User.company.name)}</div>`).join("")}
                <div class="caissier-avatar top">${User.createMemberProfile(connected.picture ?? User.company?.logoUrl, connected.userName ?? User.company.name)}</div>
            </div>
        `;

        const popover = `
            <div class="caissier-popover">
                <span class="caissier-period">Du 21/11/2026 au ../../....</span>
                ${cashiers.map((c, i) => create_listTitle(
                    User.createMemberProfile(c.picture ?? User.company?.logoUrl, c.userName ?? User.company.name),
                    create_simple_text(c.userName ?? User.company.name, "var(--small-size)", "var(--dark-color)", "start", "500"),
                    create_simple_text(`${label(i)} · ${c.role || "Propriétaire"}`, "var(--small-size)", "var(--text-color)", "start", ""),
                    "",
                    create_simple_text("25 000 XOF", "var(--small-size)", "var(--primary-color)", "end", "600")
                )).join("")}
            </div>
        `;

        return `
            <div class="caissier-block">
                ${create_listTitle(
                    stack,
                    create_simple_text(connected.userName ?? User.company.name, "var(--normal-size)", "var(--dark-color)", "start", "600"),
                    create_simple_text(label(cashiers.indexOf(connected)), "var(--small-size)", "var(--text-color)", "start", "")
                )}
                ${popover}
            </div>
        `;
    }

}