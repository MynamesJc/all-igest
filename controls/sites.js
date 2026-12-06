import { LocalStorage } from "./localstorage.js";
import { siteService } from "../services/php-services/sites.js";
import { User } from "./users.js";
import { Company } from "./company.js";

export class Sites {
    constructor({ siteId = null, siteStatut = "", name = "", imageSite = "", adresse = "", tel = "", entrepId = "" } = {}) {
        this.siteId     = siteId;
        this.siteStatut = siteStatut;
        this.name       = name;
        this.imageSite  = imageSite;
        this.adresse    = adresse;
        this.tel        = tel;
        this.entrepId   = entrepId;
    }

    static ownerSites = [];

    static selectedSiteId = null;

    static get selectedSite() {
        return Sites.getSiteById(Sites.selectedSiteId);
    }

    static onSelect = () => {};

    static async getOwnerSites() {
        const r = await siteService.getOwnerSites();
        Sites.ownerSites = r.status === "success" ? (r.ownerSites || []) : [];

        if (!Sites.ownerSites.some(s => String(s.siteId) === String(Sites.selectedSiteId))) {
            Sites.selectedSiteId = Sites.ownerSites[0]?.siteId ?? null;
        }

        this.initSelectedSite();
        return Sites.ownerSites;
    }

    static getSiteById(siteId) {
        return Sites.ownerSites.find(s => String(s.siteId) === String(siteId)) || null;
    }


    static async createOwnerSite(data) {
        const company = LocalStorage.getCompany();  
        if (!company?.entrepId) throw new Error("Aucune entreprise sélectionnée.");

        const r = await siteService.createOwnerSite({ ...data, entrepId: company.entrepId });
        if (r.status !== "success") throw new Error(r.message || "Création impossible");
        return r;
    }
    

    static async updateOwnerSite(data) {
        const r = await siteService.updateOwnerSite(data);
        if (r.status !== "success") throw new Error(r.message || "Modification impossible");
        return r;
    }

    static async deleteOwnerSite(siteId) {
        const r = await siteService.deleteOwnerSite(siteId);
        if (r.status !== "success") throw new Error(r.message || "Suppression impossible");
        return r;
    }



    // UI

    static async createSiteList(onSelect = () => {}, onAdd = () => {}, reload = true) {
        if (reload) await Sites.getOwnerSites();
        Sites.onSelect = onSelect;

        const addButton = create_icon_button(get_icon("add"), "var(--text-light)", "", onAdd);

        const items = Sites.ownerSites.map(site => {
            const active = String(site.siteId) === String(Sites.selectedSiteId);
            const image = site.imageSite
                ? `<img src="${site.imageSite}" alt="${site.name}">`
                : `<span class="site-initial">${(site.name || "?").charAt(0).toUpperCase()}</span>`;

            return `
                <div class="site-item ${active ? "active" : ""}" data-site-id="${site.siteId}" title="${site.name}">
                    <div class="site-thumb">${image}</div>
                    <span class="site-name">${site.name || ""}</span>
                </div>
            `;
        }).join("");

        return `
            ${items ? `<span class="site-list-title">Sites</span>${items}` : ""}
            ${addButton}
        `;
    }

    static initSelectedSite(){
        const siteNameContainer = document.getElementById("site-selected-name");
        const site = Sites.selectedSite?.name ?? "Aucun site"
        siteNameContainer.innerHTML = site;
    }

    static selectSite(siteId) {
        const site = Sites.getSiteById(siteId);
        if (!site) return null;

        Sites.selectedSiteId = site.siteId;
        document.querySelectorAll(".site-item.active").forEach(el => el.classList.remove("active"));
        document.querySelector(`.site-item[data-site-id="${site.siteId}"]`)?.classList.add("active");

        Sites.initSelectedSite();
        return site;
    }

    static connectSite(){

    }
}

document.addEventListener("click", (e) => {
    const item = e.target.closest(".site-item");
    if (!item) return;

    const site = Sites.selectSite(item.dataset.siteId);
    if (!site) return;

    Sites.onSelect(site);
    document.dispatchEvent(new CustomEvent("site:selected", { detail: site }));
});