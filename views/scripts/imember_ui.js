import { create_leftContent } from "../../components/leftcontent.js";
import { MemberPopup } from "../../components/member-popup.js";
import { create_rightContent } from "../../components/rightcontent.js";
import { Sites } from "../../controls/sites.js";
import { User } from "../../controls/users.js";

export class ImemberUI {

    static selectedMember = null;
    
    static currentTab = "infos";

    static _listToken = 0;

    static async build_imemberContent() {
        if(document.querySelector(".imember-left-content")) return;
        User.resetMemberFilter();

        const container = document.getElementById("layout-main");

        
        container.innerHTML = `
            ${create_leftContent(`${create_default_content(create_loader(""), "Chargement", "Récupération des membres")}`)}
        `;

        const [dashkit] = await Promise.all([
            User.createUserDashkit(),
        ]);

        const left_html = `
        <div class="imember-left-content scrollable-content">
            <div class="imember-header imember-head">
                ${create_listTitle(
                    "",
                    create_simple_text("I-MEMBER", "var(--marge-size)", "var(--primary-color)", "start", "600"),
                    create_simple_text("Gestion du personnel", "var(--normal-size)", "var(--text-color)", "start", "")
                )}
                <div class="head-right scrollable-content">
                    ${dashkit}
                </div>
            </div>

            <div class="imember-body">
                <div class="imember-body-head imember-head">
                    <div class="head-left">
                        ${create_scrollable_nav_button([["all", "Tous"], ["B", "Niveau B"], ["C", "Niveau C"], ["D", "Niveau D"]], (value) => ImemberUI.setLevel(value))}
                    </div>
                    <div class="head-right">
                        ${create_simple_input("Rechercher un membre", "", (value) => ImemberUI.search(value))}
                    </div>
                </div>
                <div class="imember-body-content">

                </div>
            </div>
        </div>`;

    
        container.innerHTML = `
            ${create_leftContent(left_html)}
        `;

        await ImemberUI.renderMemberList(true);

        ImemberUI.selectedMember = ImemberUI.selectedMember || User.defaultOwnerMember;
        ImemberUI.renderMemberInfos(ImemberUI.selectedMember);

        if(!User.ownerMembers.length) clear_right_content();
    }
    

    static async renderMemberList(reload = false) {
        const container = document.querySelector(".imember-left-content .imember-body-content");
        if (!container) return;

        const token = ++ImemberUI._listToken;
        container.innerHTML = create_default_content(create_loader(""), "Chargement", "Récupération des membres");

        const html = await User.createOwnerUserList((m) => ImemberUI.selectMember(m), reload);
        if (token !== ImemberUI._listToken) return;

        container.innerHTML = html;
        ImemberUI.markSelected();
    }


    static selectMember(member) {
        ImemberUI.selectedMember = member;
        const layout_main = document.getElementById("layout-main");
        if (!layout_main.querySelector(".right-content")) {
            layout_main.insertAdjacentHTML("beforeend", create_rightContent(""));
        }

        ImemberUI.setTab("infos");

        if (is_compact()) open_right_content();
    }

    static setTab(tab) {
        ImemberUI.currentTab = tab;
        ImemberUI.renderCurrentTab();
    }

    static renderCurrentTab() {
        const container = document.querySelector(".body-content-body");
        if (!container) return;

        if (!this.selectedMember) {
            container.innerHTML = `<p style="color:var(--text-color)">Sélectionne un membre</p>`;
            return;
        }

        const tabs = {
            infos:      () => ImemberUI.renderMemberInfos(ImemberUI.selectedMember),
            activities: () => ImemberUI.renderMemberActivities(ImemberUI.selectedMember),
            rapport:    () => ImemberUI.renderMemberRapport(ImemberUI.selectedMember),
        };
        (tabs[ImemberUI.currentTab] || tabs.infos)();

    }


    static renderMemberInfos(member = {}) {
        console.log("member", member);
        const online = member.session?.userStatut === "connected";

        const container = document.querySelector(".right-content");

        const item = (icon, label, value) => create_listTitle(
            get_icon(icon),
            create_simple_text(label, "var(--small-size)", "var(--text-color)", "start", ""),
            create_simple_text(value || "", "var(--normal-size)", "var(--dark-color)", "start", "500")
        );

        const section = (title, items) => `
            <div class="info-section">
                <h4 class="info-section-title title">${title}</h4>
                ${items.join("")}
            </div>
        `;

        
        container.innerHTML = `
            <div class="imember-right-content">
                <div class="head-content">
                    ${create_listTitle(
                        `<div data-viewer-src="${member.picture}" data-viewer-name="${member.userName}" data-viewer-subtitle="${member.role}">
                            ${User.createMemberProfile(member.picture, member.userName)}
                        </div>`,
                        create_simple_text(member.userName, "var(--normal-size)", "var(--dark-color)", "start", "500"),
                        create_simple_text(`<span class="status-badge ${online ? "online" : "offline"}">${online ? "En ligne" : "Hors ligne"}</span>`, "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("more-vertical"), "", "", (e, btn) => {
                            show_dropdown(btn, [
                                { icon: "assign-member", text: "Affecter",  onclick: () => MemberPopup.showAssignMember(User.ownerMembers, Sites.ownerSites, `${member.userId}`) },
                                { icon: "edit",          text: "Modifier",  onclick: () => MemberPopup.showEditMember(member) },
                                { icon: "trash",         text: "Supprimer", onclick: () => MemberPopup.showDeleteMember(member), color: "#e5484d" },
                            ]);
                        }),
                        true
                    )}
                </div>
                <div class="head-content">
                    ${create_navTextButtons([
                        ["Infos",     () => ImemberUI.setTab("infos")],
                        ["Activités", () => ImemberUI.setTab("activities")],
                        ["Rapport",   () => ImemberUI.setTab("rapport")],
                    ],
                    0,
                    { style: "border-bottom : 2px solid var(--surface-hover); width : 100%;" })}
                </div>
                <div class="body-content-body scrollable-content">
                    ${section("Informations du compte", [
                        item("user", "Nom complet", member.userName),
                        item("map-pin", "Adresse", member.adresse),
                        item("mail", "Email", member.email),
                        item("phone", "Téléphone", member.Tel),
                        item("image", "Photo d'identité",
                            `<span class="text-link" role="button" tabindex="0"
                            data-viewer-src="${member.picture}"
                            data-viewer-name="${member.userName}"
                            data-viewer-subtitle="Photo d'identité">Voir la photo
                        </span>`),
                        item("briefcase", "Rôle", member.role),
                        item("users", "Personnel", member.userProfile),
                        item("calendar", "Date d'enregistrement", member.created_at),
                        item("calendar", "Dernière modification", member.updated_at),
                    ])}

                    ${section("Informations du site de travail", [
                        item("building", "Site de travail", member.siteName ?? "Non affecté" ),
                    ])}

                    ${section("Informations de connexion", [
                        item("lock", "Code Auth", member.session?.authcode ?? "Aucun" ),
                    ])}
                </div>
            </div>
        `;

    }

    static renderMemberActivities(member = {}) {
        const container = document.querySelector(".body-content-body");
        if (!container) return;
        container.innerHTML = create_default_content(
            ``,
            "Aucune activité",
            `Les actions de ${member.userName || "ce membre"} apparaîtront ici.`
        );
    }

    static renderMemberRapport(member = {}) {
        const container = document.querySelector(".body-content-body");
        if (!container) return;

        container.innerHTML = create_default_content(
            ``,
            "Aucun rapport disponible",
            `Le rapport de ${member.userName || "ce membre"} (présences, performances, ventes) sera généré ici dès que des données seront disponibles.`
        );
    }


    static build_imemberOptions() {
        const container = document.getElementById("layout-right");
        container.innerHTML = `
            ${create_icon_button(get_icon("assign-member"), "var(--text-light)", "", async () => {
                try {
                    const [members, sites] = await Promise.all([
                        User.getOwnerUsers(),
                        Sites.getOwnerSites()
                    ]);

                    MemberPopup.showAssignMember(
                        members || [],
                        sites || [],
                        ImemberUI.selectedMember?.userId
                    );
                    console.log("asigning", members);
                    console.log("asigning", sites);
                } catch (err) {
                    console.error(err);
                    create_notify().error("Échec", "Impossible de charger les membres et sites.");
                }
            })}

            ${create_icon_button(get_icon("add"), "var(--text-light)", "", () => MemberPopup.showAddMember())}
        `;
    }
   
    static _searchTimer = null;

    static setLevel(level) {
        User.setMemberFilter({ level });
        ImemberUI.renderMemberList();
    }

    static search(value) {
        clearTimeout(ImemberUI._searchTimer);
        ImemberUI._searchTimer = setTimeout(() => {
            User.setMemberFilter({ query: value || "" });
            ImemberUI.renderMemberList();
        }, 200);
    }

    static markSelected() {
        document.querySelectorAll(".members-table tr.active").forEach(r => r.classList.remove("active"));
        const id = ImemberUI.selectedMember?.userId;
        if (!id) return;
        document.querySelector(`.members-table tr[data-user-id="${id}"]`)?.classList.add("active");
    }


}