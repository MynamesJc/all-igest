import { create_leftContent } from "../../components/leftcontent.js";
import { create_rightContent } from "../../components/rightcontent.js";
import { SitePopup } from "../../components/site-popup.js";
import { Historique } from "../../controls/historiques.js";
import { Sites } from "../../controls/sites.js";
import { User } from "../../controls/users.js";

export class SiteUI {

    static get site() { return Sites.selectedSite; }



    static async build_SiteContent() {
        const container = document.getElementById("layout-main");
        const site = SiteUI.site;

        if (!site) {
            container.innerHTML = create_leftContent(create_default_content(
                get_icon("building", 40),
                "Aucun site",
                "Ajoutez un site avec le bouton +."
            ));
            return;
        }

        container.innerHTML = `
            ${create_leftContent(`${create_default_content(create_loader(""), "Chargement", "Récupération des données")}`)}
        `;

        const company = User.company;
        const members = await User.getSiteMembers(site.siteId);
        const manager = members.find(m => {
            const role = (m.role || "").toLowerCase();
            return role.includes("responsable") || role.includes("gérant");
        });
        const active = (site.siteStatut || "").toLowerCase() === "opened";

        const image = site.imageSite
            ? `<img src="${site.imageSite}" alt="${site.name}">`
            : `<span class="site-initial">${(site.name || "?").charAt(0).toUpperCase()}</span>`;

        const field = (label, icon, value, color = "") => `
            <div class="site-field">
                ${create_simple_text(label, "var(--small-size)", "var(--text-color)", "start", "")}
                <div class="site-field-value" ${color ? `style="color:${color}"` : ""}>
                    ${icon ? get_icon(icon, 16) : ""}
                    ${create_simple_text(value || "—", "var(--normal-size)", color || "var(--dark-color)", "start", "500")}
                </div>
            </div>
        `;

        const membersHtml = await User.createSiteMembersList(site.siteId);

        const left_html = `
        <div class="background-div site-left-content scrollable-content">

            <div class="site-card site-header site-head">
                ${create_listTitle(
                    `<div class="profile lg" data-viewer-src="${site.imageSite || ""}" data-viewer-name="${site.name}" data-viewer-subtitle="${site.adresse || ""}">${image}</div>`,
                    create_simple_text(site.name, "var(--normal-size)", "var(--dark-color)", "start", "600"),
                    create_simple_text(site.adresse || "—", "var(--small-size)", "var(--text-color)", "start", ""),
                    "",
                    create_icon_button(get_icon("more-vertical"), "", "", (e, btn) => {
                        show_dropdown(btn, [
                            { icon: "open-site", text: "Ouvrir le site", onclick: () => console.log("ouvrir site", site.siteId) },
                            { icon: "login",     text: "Se connecter",   onclick: () => console.log("se connecter", site.siteId) },
                            { icon: "history",   text: "Historique",     onclick: () => {  SiteUI.renderSiteHistorique(); if (is_compact()) open_right_content();}},
                            { icon: "edit",      text: "Modifier",       onclick: () => SitePopup.showEditSite(site) },
                            { icon: "trash",     text: "Supprimer",      onclick: () => SitePopup.showDeleteSite(site), color: "#e5484d" },
                        ]);
                    })
                )}
            </div>

            <div class="site-card site-info">
                <div class="site-info-grid">
                    ${field("Nom du site", "", site.name)}
                    ${field("Date de création", "calendar", formatDate(site.created_at))}
                    ${field("Adresse", "map-pin", site.adresse)}
                    ${field("Dernière modification", "calendar", formatDate(site.updated_at, true))}
                    ${field("Téléphone", "phone", site.tel)}
                    ${field("Statut", "check circle", active ? "Ouvert" : "Fermé", active ? "var(--succes-color)" : "var(--text-muted-color)")}
                    ${field("Email", "mail", company?.email)}
                    ${field("Responsable", "user", manager?.userName ?? "Aucun")}
                </div>
            </div>

            <div class="site-card site-info">
                <div class="site-card-head">
                    ${create_listTitle(
                        get_icon("users", 18),
                        create_simple_text("Équipe du site", "var(--normal-size)", "var(--dark-color)", "start", "600"),
                        "",
                        "",
                        `<span class="count-chip">${members.length} Membre${members.length > 1 ? "s" : ""}</span>`
                    )}
                </div>
                ${membersHtml}
            </div>

            <div class="site-card site-info">
                <div class="site-card-head">
                    ${create_listTitle(
                        get_icon("calendar", 18),
                        create_simple_text("Activités du jour", "var(--normal-size)", "var(--dark-color)", "start", "600")
                    )}
                </div>
                ${create_default_content("", "Bloc d'activités", "Disponible prochainement.")}
            </div>

        </div>
        `;

        const right_html = ``;

        container.innerHTML = `
            ${create_leftContent(left_html)}
            ${create_rightContent(right_html)}
        `;

        SiteUI.renderSiteHistorique();
        close_layout("layout-right");
    }

    static async renderSiteList() {
        const container = document.querySelector(".aside-top .options");
        container.innerHTML = await Sites.createSiteList(
            () => {
                SiteUI.build_SiteContent();
                close_layout("layout-right");
            },
            () => SitePopup.showAddSite()
        );
        SiteUI.build_SiteContent();
    }


    static async renderSiteHistorique() {
        const site = SiteUI.site;
        if (!site) return;

        document.querySelector(".right-content").innerHTML = `
            <div class="site-right-content">
                <div class="site-head">
                    ${create_listTitle(
                        get_icon("history", 20),
                        create_simple_text("Historiques d'activité", "var(--normal-size)", "var(--dark-color)", "start", "600"),
                        create_simple_text(site.name, "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        "",
                        true
                    )}
                </div>
                <div class="site-history scrollable-content">
                    ${create_default_content(create_spinner_2(""))}
                </div>
            </div>
        `;

        const container = document.querySelector(".site-history");
        const rows = await Historique.logSiteHistorique(site.siteId);
        if (!container.isConnected) return;

        container.innerHTML = Historique.renderSiteHistorique(rows);
    }

}