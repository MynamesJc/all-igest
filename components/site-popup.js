import { Sites } from "../controls/sites.js";
import { Validator } from "../controls/validators.js";
import { SiteUI } from "../views/scripts/site_ui.js";

export class SitePopup {

    static showAddSite()      { return SitePopup.open_site_form(); }
    static showEditSite(site) { return SitePopup.open_site_form(site); }

    static open_site_form(site = null) {
        const editing = !!site;

        const data = editing ? {
            siteId:  site.siteId,
            name:    site.name,
            adresse: site.adresse,
            tel:     site.tel
        } : {};

        const set = (key) => (value) => { data[key] = value; };
        let ov;
        const close = () => ov.close();

        const submit = async () => {
            
            const required = ["name", "adresse", "tel"];
            const warn = (msg) => create_notify().warn("Attention !", msg);

            if (required.some(key => !data[key])) return warn("Tous les champs sont requis.");
            if (!Validator.tel(data.tel))         return warn("Numéro de téléphone invalide.");

            if (data.imageSite instanceof File)
                data.imageSite = await Validator.compressImage(data.imageSite);

            if (!editing && !Validator.file(data.imageSite))
                return warn("Image requise : jpg, png ou webp, 2 Mo maximum.");
            if (editing && data.imageSite && !Validator.file(data.imageSite))
                return warn("L'image doit être au format jpg, png ou webp, 2 Mo maximum.");

            const n = create_notify(editing ? "Modification en cours" : "Création en cours", "Veuillez patienter...");

            try {
                if (editing) await Sites.updateOwnerSite(data);
                else         await Sites.createOwnerSite(data);

                n.success(editing ? "Site modifié" : "Site créé",
                          editing ? `${data.name} a bien été mis à jour.` : `${data.name} a bien été ajouté.`);

                await Sites.getOwnerSites();
                SiteUI.renderSiteList();

                if (editing) {
                    const updated = Sites.ownerSites.find(s => s.siteId === site.siteId);
                    if (updated) {
                        Sites.selectSite(updated.siteId);
                        SiteUI.build_SiteContent();
                    };
                }
                close();
            } catch (err) {
                console.error(err);
                n.error("Échec", err.message || "L'opération a échoué.");
            }
        };

        const content = `
            <div class="add-site-popup popup">

                <div class="popup-header">
                    ${create_listTitle(
                        get_icon(editing ? "edit" : "map-pin"),
                        create_simple_text(editing ? "Modification de site" : "Création de site", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text(editing ? "Modifier les informations du site" : "Ajouter un site pour sa gestion", "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)
                    )}
                </div>

                <div class="popup-body scrollable-content">
                    <div class="popup-photo">
                        ${create_photo_input("Ajouter une image du site", set("imageSite"), editing ? site.imageSite : "")}
                    </div>

                    ${create_field("Nom du site", create_default_input("", set("name"),    "text", "", data.name))}
                    ${create_field("Adresse",     create_default_input("", set("adresse"), "text", "", data.adresse))}
                    ${create_field("Téléphone",   create_default_input("", set("tel"),     "tel",  "", data.tel))}
                </div>

                <div class="popup-footer">
                    <p class="assign-note" style="text-align:center">
                        Vous pouvez modifier les informations du site après l'avoir ${editing ? "modifié" : "créé"}.
                    </p>
                    <div class="popup-actions">
                        ${create_simple_button("Annuler", "var(--text-color)", "var(--surface-hover)", "100%", close)}
                        ${create_simple_button(editing ? "Modifier" : "Valider", "#fff", "var(--primary-color)", "100%", submit)}
                    </div>
                </div>

            </div>
        `;

        ov = create_overlay(content, true, "center");
        return ov;
    }

    static async showDeleteSite(site) {
        const ok = await create_alert(
            "Supprimer ce site ?",
            `${site.name} sera définitivement supprimé.`,
            "Annuler",
            "Supprimer"
        );
        if (!ok) return;

        const n = create_notify("Suppression en cours", "Veuillez patienter...");

        try {
            await Sites.deleteOwnerSite(site.siteId);
            n.success("Site supprimé", `${site.name} a bien été supprimé.`);
            await Sites.getOwnerSites();
            SiteUI.renderSiteList();

        } catch (err) {
            console.error(err);
            n.error("Échec", err.message || "La suppression a échoué.");
        }
    }
}