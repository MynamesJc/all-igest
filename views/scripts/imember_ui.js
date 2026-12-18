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
        if (document.querySelector(".imember-left-content")) return;
        User.resetMemberFilter();

        const container = document.getElementById("layout-main");
        container.innerHTML = create_leftContent(
            create_default_content(create_loader(""), "Chargement", "Récupération des membres")
        );

        const dashkit = await User.createUserDashkit();

        container.innerHTML = create_leftContent(`
            <div class="imember-left-content scrollable-content">
                <div class="imember-header imember-head">
                    ${create_listTitle(
                        "",
                        create_simple_text("I-MEMBER", "var(--marge-size)", "var(--primary-color)", "start", "600"),
                        create_simple_text("Gestion du personnel", "var(--normal-size)", "var(--text-color)", "start", "")
                    )}
                    <div class="head-right">${dashkit}</div>
                </div>
                <div class="imember-body">${await ImemberUI.createMemberListView()}</div>
            </div>`);

        ImemberUI.selectedMember ||= User.defaultOwnerMember;
        if (ImemberUI.selectedMember) ImemberUI.renderMember(ImemberUI.selectedMember);
        else clear_right_content();
    }


    static async createMemberListView(reload = false) {
        const levels = [["all", "Tous"], ["B", "Niveau B"], ["C", "Niveau C"], ["D", "Niveau D"]];
        let timer;

        const renderMembers = async (force = false) => {
            const container = document.querySelector(".imember-body-content");
            if (!container) return;

            const token = ++ImemberUI._listToken;
            container.innerHTML = create_default_content(create_loader(""), "Chargement", "Récupération des membres");

            const html = await User.createOwnerUserList(m => ImemberUI.selectMember(m), force);
            if (token !== ImemberUI._listToken) return;

            container.innerHTML = html;
            ImemberUI.markSelected();
        };

        const html = `
            <div class="imember-body-head imember-head">
                <div class="head-left">
                    ${create_scrollable_nav_button(levels, level => {
                        User.setMemberFilter({ level });
                        renderMembers();
                    })}
                </div>
                <div class="head-right">
                    ${create_simple_input("Rechercher un membre", "", v => {
                        clearTimeout(timer);
                        timer = setTimeout(() => {
                            User.setMemberFilter({ query: v || "" });
                            renderMembers();
                        }, 200);
                    })}
                </div>
            </div>
            <div class="imember-body-content">
            
            </div>`;

        if (reload) {
            document.querySelector(".imember-body").innerHTML = html;
            renderMembers(true);
            return;
        }

        setTimeout(() => renderMembers(true), 0);
        return html;
    }

    static selectMember(member) {
        ImemberUI.selectedMember = member;
        ImemberUI.currentTab = "infos";

        const main = document.getElementById("layout-main");
        if (!main.querySelector(".right-content")) {
            main.insertAdjacentHTML("beforeend", create_rightContent(""));
        }

        ImemberUI.renderMember(member);
        ImemberUI.markSelected();
        if (is_compact()) open_right_content();
    }

    static markSelected() {
        document.querySelectorAll(".members-table tr.active").forEach(r => r.classList.remove("active"));
        const id = ImemberUI.selectedMember?.userId;
        if (id) document.querySelector(`.members-table tr[data-user-id="${id}"]`)?.classList.add("active");
    }


    static renderMember(member) {
        const container = document.querySelector(".right-content");
        if (!container) return;

        const online = member.session?.userStatut === "connected";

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
                    ], 0, { style: "border-bottom: 2px solid var(--surface-hover); width: 100%;" })}
                </div>
                <div class="body-content-body scrollable-content"></div>
            </div>`;
        ImemberUI.renderCurrentTab();
    }

    static setTab(tab) {
        ImemberUI.currentTab = tab;
        ImemberUI.renderCurrentTab();
    }

    static renderCurrentTab() {
        const container = document.querySelector(".body-content-body");
        const m =  ImemberUI.selectedMember ;
        if (!container || !m) return;

        const name = m.userName || "ce membre";
        const tabs = {
            infos: () => ImemberUI.infosHtml(m),
            activities: () => create_default_content("", "Aucune activité", `Les actions de ${name} apparaîtront ici.`),
            rapport: () => create_default_content("", "Aucun rapport disponible", `Le rapport de ${name} (présences, performances, ventes) sera généré ici dès que des données seront disponibles.`),
        };

        container.innerHTML = (tabs[ImemberUI.currentTab] || tabs.infos)();
    }

    static infosHtml(m) {
        const item = (icon, label, value) => create_listTitle(
            get_icon(icon),
            create_simple_text(label, "var(--small-size)", "var(--text-color)", "start", ""),
            create_simple_text(value || "", "var(--normal-size)", "var(--dark-color)", "start", "500")
        );

        const section = (title, items) => `
            <div class="info-section">
                <h4 class="info-section-title title">${title}</h4>
                ${items.join("")}
            </div>`;

        const photo = `<span class="text-link" role="button" tabindex="0"
            data-viewer-src="${m.picture}" data-viewer-name="${m.userName}"
            data-viewer-subtitle="Photo d'identité">Voir la photo</span>`;

        return `
            ${section("Informations du compte", [
                item("user", "Nom complet", m.userName),
                item("map-pin", "Adresse", m.adresse),
                item("mail", "Email", m.email),
                item("phone", "Téléphone", m.Tel),
                item("image", "Photo d'identité", photo),
                item("briefcase", "Rôle", m.role),
                item("users", "Personnel", m.userProfile),
                item("calendar", "Date d'enregistrement", m.created_at),
                item("calendar", "Dernière modification", m.updated_at),
            ])}
            ${section("Informations du site de travail", [
                item("building", "Site de travail", m.siteName ?? "Non affecté"),
            ])}
            ${section("Informations de connexion", [
                item("lock", "Code Auth", m.session?.authcode ?? "Aucun"),
            ])}`;
    }


    static build_imemberOptions() {
        document.getElementById("layout-right").innerHTML = `
            ${create_icon_button(get_icon("assign-member"), "var(--text-light)", "", async () => {
                try {
                    const [members, sites] = await Promise.all([User.getOwnerUsers(), Sites.getOwnerSites()]);
                    MemberPopup.showAssignMember(members || [], sites || [], ImemberUI.selectedMember?.userId);
                } catch (err) {
                    console.error(err);
                    create_notify().error("Échec", "Impossible de charger les membres et sites.");
                }
            })}
            ${create_icon_button(get_icon("add"), "var(--text-light)", "", () => MemberPopup.showAddMember())}`;
    }
}