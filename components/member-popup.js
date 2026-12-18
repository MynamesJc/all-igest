import { Sites } from "../controls/sites.js";
import { User } from "../controls/users.js";
import { Validator } from "../controls/validators.js";
import { ImemberUI } from "../views/scripts/imember_ui.js";
import { SiteUI } from "../views/scripts/site_ui.js";



export class MemberPopup {

    static showAddMember()          { return MemberPopup.open_member_form(); }
    static showEditMember(member)   { return MemberPopup.open_member_form(member); }

    static open_member_form(member = null) {
        const editing = !!member;

        const data = editing ? {
            userId:      member.userId,
            name:        member.userName,
            email:       member.email,
            address:     member.adresse,
            tel:         member.Tel,
            userProfile: member.userProfile,
            role:        member.role
        } : {};

        const set = (key) => (value) => { data[key] = value; };
        let ov;
        const close = () => ov.close();

        const submit = async () => {
            const required = ["name", "email", "address", "tel", "userProfile", "role"];
            const warn = (msg) => create_notify().warn("Attention !", msg);

            if (required.some(key => !data[key])) return warn("Tous les champs sont requis.");
            if (!Validator.email(data.email))     return warn("Email invalide.");
            if (!Validator.tel(data.tel))         return warn("Numéro de téléphone invalide.");

            if (!editing && !Validator.file(data.picture))
                return warn("Uploadez une photo au format jpg ou png.");
            if (editing && data.picture && !Validator.file(data.picture))
                return warn("La photo doit être au format jpg ou png.");

            const n = create_notify(editing ? "Modification en cours" : "Création en cours", "Veuillez patienter...");

            try {
                if (editing) await User.updateOwnerMember(data);
                else         await User.createOwnerMember(data);

                n.success(editing ? "Membre modifié" : "Membre créé",
                        editing ? `${data.name} a bien été mis à jour.` : `${data.name} a bien été ajouté.`);

                
                await User.loadOwnerMembers();
                ImemberUI.createMemberListView(true);
                User.createUserDashkit(true);

                if (editing) {
                    const updated = User.ownerMembers.find(m => m.userId === member.userId);
                    if (updated) ImemberUI.selectMember(updated);
                }
                close();
            } catch (err) {
                console.error(err);
                n.error("Échec", err.message || "L'opération a échoué.");
            }
        };

        const levels = [["B", "Niveau B"], ["C", "Niveau C"], ["D", "Niveau D"]];
        const roles  = ["Gérant", "Responsable", "Caissier(ère)", "Serveur(se)", "Agent commercial"];

        const content = `
            <div class="add-member-popup popup">

                <div class="popup-header">
                    ${create_listTitle(
                        get_icon(editing ? "edit" : "user"),
                        create_simple_text(editing ? "Modification de membre" : "Création de membre", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text(editing ? "Modifier les informations du membre" : "Ajouter un membre à votre personnel", "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)
                    )}
                </div>

                <div class="popup-body scrollable-content">
                    <div class="popup-photo">
                        ${create_photo_input("Ajouter une photo d'identité", set("picture"), editing ? member.picture : "")}
                    </div>

                    ${create_field("Nom complet", create_default_input("", set("name"), "text", "", data.name))}
                    ${create_field("Email",       create_default_input("", set("email"), "email", "", data.email))}
                    ${create_field("Adresse",     create_default_input("", set("address"), "text", "", data.address))}
                    ${create_field("Téléphone",   create_default_input("", set("tel"), "tel", "", data.tel))}

                    ${create_field("Niveau d'action",
                        create_select_input("Aucun niveau sélectionné", levels, set("userProfile"), data.userProfile))}

                    ${create_field("Rôle",
                        create_select_input("Aucun rôle sélectionné", roles, set("role"), data.role))}
                </div>

                <div class="popup-footer">
                    ${create_links_text(
                        [{ normalText: "Les personnel de niveau.", linkText: "En savoir plus.", url: "#" }],
                        "var(--small-size)", "var(--text-color)", "center", "", "100%"
                    )}
                    <div class="popup-actions">
                        ${create_simple_button("Annuler", "var(--text-color)", "var(--surface-hover)", "auto", close)}
                        ${create_simple_button(editing ? "Modifier" : "Valider", "#fff", "var(--primary-color)", "auto", submit)}
                    </div>
                </div>

            </div>
        `;

        ov = create_overlay(content, true, "center");
        return ov;
    }

    static async showDeleteMember(member) {
        const ok = await create_alert(
            "Supprimer ce membre ?",
            `${member.userName} sera définitivement retiré de votre personnel.`,
            "Annuler",
            "Supprimer"
        );
        if (!ok) return;

        const n = create_notify("Suppression en cours", "Veuillez patienter...");

        try {
            await User.deleteOwnerMember(member.userId);
            n.success("Membre supprimé", `${member.userName} a bien été retiré.`);

            await User.loadOwnerMembers();
            ImemberUI.createMemberListView(true);
            User.createUserDashkit(true);


           
        } catch (err) {
            console.error(err);
            n.error("Échec", err.message || "La suppression a échoué.");
        }
    }


    static showAssignMember(members = [], sites = [], defaultMemberId = "") {

        const siteList = sites.map(s => ({
            siteId:   s.siteId,
            siteName: s.name ?? ""
        }));

        const data = {
            userId: defaultMemberId || "",
            siteId:   ""
        };
        let ov;

        const close = () => ov.close();

        const updateNote = () => {
            const note   = ov.querySelector(".assign-note");
            const member = members.find(m => String(m.userId) === String(data.userId));
            const site   = siteList.find(s => String(s.siteId) === String(data.siteId));

            note.innerHTML = (member && site)
                ? `Le membre <b>${member.userName}</b> affecté au <b>${site.siteName.toUpperCase()}</b> aura désormais la possibilité d'interagir sur ce site en tant que <b>${member.role || "membre"}</b> et ses activités seront centralisées sur ce dernier et généralisées sur le Dashboard du propriétaire de l'entreprise.`
                : "";
        };

        const onMember = (value) => { data.userId = value; updateNote(); };
        const onSite   = (value) => { data.siteId   = value; updateNote(); };

        const submit = async () => {
            if (!data.userId || !data.siteId)
                return create_notify().warn("Attention !", "Sélectionnez un membre et un site.");

            const n = create_notify("Affectation en cours", "Veuillez patienter...");
            try {
                const memberAssigned = members.find(m => m.userId === data.userId);
                const siteAssigned   = siteList.find(s => s.siteId === data.siteId);

                await User.assignMemberToSite(data.userId, data.siteId);

                n.success("Membre affecté", `${memberAssigned.userName} est bien affecté(e) au site ${siteAssigned.siteName}`);

                await User.loadOwnerMembers();        
                ImemberUI.createMemberListView(true);

                const updated = User.ownerMembers.find(m => m.userId === data.userId);
                if (updated) ImemberUI.selectMember(updated); 

                await Sites.getOwnerSites();
                SiteUI.renderSiteList();

                const updatedSite = Sites.ownerSites.find(s => s.siteId === data.siteId);
                if (updatedSite) {
                        console.log("hope");
                        Sites.selectSite(updatedSite.siteId);
                        SiteUI.build_SiteContent();
                        console.log("dup");
                };

                close();
            } catch (err) {
                console.error(err);
                n.error("Échec", err.message || "L'affectation a échoué.");
            }
        };

        const content = `
            <div class="assign-member-popup popup">

                <div class="popup-header">
                    ${create_listTitle(
                        get_icon("assign-member"),
                        create_simple_text("Affectation de membre", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text("Affecter un membre à un site", "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)
                    )}
                </div>

                <div class="popup-body popup-body-tall">
                    ${create_field("Sélectionner un membre",
                        create_select_input("Aucun membre sélectionné",
                            members.map(m => [m.userId, m.userName]), onMember, data.userId))}

                    ${create_field("Sélectionner un site",
                        create_select_input("Aucun site sélectionné",
                            siteList.map(s => [s.siteId, s.siteName]), onSite, data.siteId))}
                </div>

                <div class="popup-footer">
                    <p class="assign-note"></p>
                    <div class="popup-actions">
                        ${create_simple_button("Annuler", "var(--text-color)", "var(--surface-hover)", "100%", close)}
                        ${create_simple_button("Valider", "#fff", "var(--primary-color)", "100%", submit)}
                    </div>
                </div>

            </div>
        `;

        ov = create_overlay(content, true, "center");
        updateNote();
        return ov;
    }
}