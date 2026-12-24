import { User as user } from "../../controls/users.js";
import { Company as company } from "../../controls/company.js";
import { Validator } from "../../controls/validators.js";
import { Toast } from "../../widgets/toast.js"
import { Sessions } from "../../controls/sessions.js";
import { LocalStorage } from "../../controls/localstorage.js";


let auth_email = "";
let auth_code = "";

let company_data = { name: "", logo: null, ifu: "", adresse: "", tel: "", email: "" };



const LOGO = `<div class="logo logo-md"><img src="../assets/images/logo3.png" alt="logo"></div>`;

const back_header = create_app_bar(
    create_icon_button(get_icon("arrow back"), "", "", (e, btn) => set_mode("not authed", -1)), "", ""
);


const not_authedContent = `
    <main id="auth-body">
        <div class="logo logo-lg"><img src="../assets/images/logo.png" alt=""></div>
        ${create_simple_text("All-IGest, votre logiciel de gestion de stock et de POS intégré", "var(--large-size)", "var(--dark-color)", "center", "bold", "80%", "3rem")}
        <div class="auth-wrapper">
            ${create_simple_text("Connectez-vous ou créer un compte", "var(--normal-size)", "var(--text-color)", "center", "", "70%", "")}
            ${create_default_input("Email",(value) => {auth_email = value}, "email")}
            ${create_links_text([{normalText : "En utilisant votre email, vous pouvez recevoir des notifications par Gmail de notre part.", linkText : "En savoir plus", url :  "#"}], "var(--small-size)", "var(--text-color)", "center", "", "70%")}
            ${create_simple_button("Continuer", "var(--light-color)", "var(--primary-color)", "70%", (e, btn) => ownerAuthing(auth_email, btn) )}
        </div>
       
    </main>
`;


const memberAuthContent = `
    <main id="auth-body">
        <div class="logo logo-lg"><img src="../assets/images/logo.png" alt=""></div>
        ${create_simple_text("Connexion membre", "var(--large-size)", "var(--dark-color)", "center", "bold", "80%", "3rem")}
        <div class="auth-wrapper">
            ${create_links_text([{normalText : `Connectez-vous en tant que membre d'une strucutre inscrite sur <span class="accent-text">All-IGest</span>.`, linkText : "Conditions générales", url :  "#"}], "var(--normal-size)", "var(--text-color)", "center", "", "70%")}
            ${create_code_input(6, (code) => {
                auth_code = code;   
            })}
            ${create_simple_text("Saisissez le code auth envoyé sur votre adresse email par l'administrateur de votre structure", "var(--normal-size)", "var(--text-color)", "center", "", "70%", "")}
            ${create_simple_button("Continuer", "var(--light-color)", "var(--primary-color)", "70%", (e, btn) => authByCode(auth_code, btn) )}
        </div>
       
    </main>
`;

const ownerSubscribingContent = `
    <main id="auth-body">
        <div class="logo logo-lg"><img src="../assets/images/logo.png" alt=""></div>
        ${create_simple_text("Créer un compte entreprise", "var(--large-size)", "var(--dark-color)", "center", "bold", "80%", "3rem")}
        <div class="auth-wrapper">
            ${create_links_text([{normalText : "Ces informations ne seront pas publiques. Elles servent de vérification d'identité de votre entreprise.", linkText : "En savoir plus.", url :  "#"}], "var(--small-size)", "var(--text-color)", "center", "", "70%")}
            ${create_simple_text("Informations entreprise", "var(--normal-size)", "var(--dark-color)", "start", "500", "70%", "")}
            <div class="auth-grid-wrapper">
                ${create_default_input("Nom de votre structure", (v) => company_data.name = v)}
                ${create_default_input("Logo de votre structure", (file) => company_data.logo = file, "file")}
                ${create_default_input("IFU", (v) => company_data.ifu = v)}
                ${create_default_input("Adresse", (v) => company_data.adresse = v)}
                ${create_default_input("Tel", (v) => company_data.tel = v, "tel")}
                ${create_default_input("Email", (v) => company_data.email = v, "email")}
            </div>
            ${create_simple_button("Confirmer", "var(--light-color)", "var(--primary-color)", "70%", (e, btn) => ownerSubscribing( btn) )}
            ${create_links_text([{normalText : "En appuyant sur Confirmer, vous créez un compte entreprise pour gérer les interactions membres - stocks - ventes de votre entreprise.", linkText : "Politique d'utilisation.", url :  "#"}], "var(--small-size)", "var(--text-color)", "center", "", "70%")}
        </div>
       
    </main>    
`;


const OwnerAuthContent = `
    <main id="auth-body">
        <div class="logo logo-lg"><img src="../assets/images/logo.png" alt=""></div>
        <div class="auth-wrapper">
            ${create_links_text([{
                normalText : `Connectez-vous à votre espace. Saisissez le code à 6 chiffres envoyé à l'adresse email <span class="accent-text " id="auth_email"> ${auth_email}</span>.`,
                linkText : "Conditions générales", url :  "#"}], "var(--normal-size)", "var(--text-color)", "center", "", "70%")}
            ${create_code_input(6, (code) => {
                auth_code = code;  
            })}
            ${create_simple_button("Confirmer", "var(--light-color)", "var(--primary-color)", "70%", (e, btn) => authByCode(auth_code, btn) )}
        </div>
       
    </main>
`;


const AUTH_MODES = {
    "not authed": {
        header: create_app_bar(LOGO, "", create_simple_button("Connexion", "var(--light-color)", "var(--primary-color)", "", () => set_mode("member try auth"))),
        body: not_authedContent,
    },
    "owner subscribing": {
        header: back_header,
        body: ownerSubscribingContent,
    },
    "owner/User E try auth": {
        header: back_header,
        body: OwnerAuthContent ,
    },
    "member try auth": {
        header: back_header,
        body: memberAuthContent,
    },
};

let activemode = "not authed";
let _switching = false;
const SLIDE_OUT_MS = 280;
const SLIDE_IN_MS = 320;

function build_auth_page() {
    const mode = AUTH_MODES[activemode];
    const body = typeof mode.body === "function" ? mode.body() : mode.body;

    document.body.innerHTML =
        mode.header +
        body +
        create_links_footer(
            { link: "#", text: "&copy; All-IGest 2026" },
            [
                { link: "#", text: "Politique de confidentialité" },
                { link: "#", text: "Politique d'utilisation" },
                { link: "#", text: "Conditions générales" },
            ],
            { link: "#", text: `de <span class="accent-text">eXaude</span>` },
        );
}


const view_parts = () => [document.body.firstElementChild, document.getElementById("auth-body")];

function slide_in_view() {
    const parts = view_parts();
    parts.forEach(el => el.classList.add("slide-in"));
    setTimeout(() => parts.forEach(el => el.classList.remove("slide-in")), SLIDE_IN_MS);
}


function set_mode(newMode, dir = 1, onReady = null) {
    if (_switching || newMode === activemode) return;
    _switching = true;

    document.documentElement.style.setProperty("--dx", `${60 * dir}px`);
    view_parts().forEach(el => el.classList.add("slide-out"));

    setTimeout(() => {
        activemode = newMode;
        build_auth_page();
        slide_in_view();
        onReady?.();
        setTimeout(() => { _switching = false; }, SLIDE_IN_MS);
    }, SLIDE_OUT_MS);
}




async function ownerAuthing(auth_email, btn) {
    if (!Validator.email(auth_email) || auth_email == "") {
        Toast.failure("Email invalide",{position : "top"})
        return;
    };

    set_button_simulating(btn, true);
    try {
        // Un User E
        const u = await user.checkUpUserByEmail(auth_email);
        if (u.status === "success" && u.user) {
            const s = new Sessions({userId : u.user.userId})
            const res = await s.create();
            if (res.status !== "success"){
                Toast.failure("Création de code Auth bloquée", { position: "top" });
                return;
            }
            set_mode("owner/User E try auth");
            return;
        };

        // Seulement un Owner
        const c = await company.checkUpByEmail(auth_email);
        if (c.status === "success" && c.company) {
            const s = new Sessions({userId : c.company.ownerId})
            const res = await s.create();
            if (res.status !== "success"){
                Toast.snackbar(res.message || "Création de code Auth bloquée", { position: "top", state : "neutral" });
                return;
            }
            set_mode("owner/User E try auth", 1, () => {
                document.getElementById("auth_email").textContent = auth_email;
            });
            return;
        };

        set_mode("owner subscribing");
    } finally {
        set_button_simulating(btn, false);
    }
}


async function ownerSubscribing(btn) {
    if (!company.company_form_valid(company_data)) return;

    set_button_simulating(btn, true);
    try {
        const owner = new user();
        const res1  = await owner.createOwner();

        if (res1.status !== "success") {
            Toast.failure("Création impossible.", { position: "top" });
            return;
        }

        const c = new company({ ...company_data, ownerId: res1.userId });
        const res2 = await c.create(company_data.logo);

        if (res2.status !== "success") {
            Toast.failure(`Création impossible company. ${res2.message}` , { position: "top" });
            return;
        }

        Toast.success("Entreprise créée avec succès.", { position: "top" });

        const s = new Sessions({userId : res1.userId})
        const res3 = await s.create();
        if (res3.status !== "success"){
            Toast.failure("Création de code Auth bloquée", { position: "top" });
            return;
        }

        set_mode("owner/User E try auth");
    } catch (err) {
        console.error(err);
        Toast.failure("Une erreur est survenue.", { position: "top" });
    } finally {
        set_button_simulating(btn, false);
    }
}


async function authByCode(auth_code, btn) {
    set_button_simulating(btn, true);
    LocalStorage.clear();
    try{

        // Ligne concernant la session
        const s = new Sessions();
        const res = await Sessions.login(auth_code);
        console.log("user", res);
        if (res.status !== "success"){
            Toast.failure("Impossible de vous connecter. Veuillez réessayer plus tard.", { position: "top" });
            return;
        }

        // Ligne concernant l'user
        
        const res2 = await user.getUser(res.session.userId);

        if (res2.status === "success") {
            const user = res2.user;
            console.log(user.userName, user.siteId);
        }

        // Ligne concernant l'entreprise
        let res3 = null;

        if(res2.user.userProfile === "A"){
            const c = new company({ownerId : res.session.userId});
            res3 = await c.getCompanyByOwnerId();
            console.log("company", res3);
            if (res3.status !== "success"){
                Toast.failure("Impossible de récuperer vos identifiants en base.", { position: "top" });
                return;
            }

            LocalStorage.setSession(res.session);
            LocalStorage.setUser(res2.user);
            LocalStorage.setCompany(res3.company);

            window.location.href = "ownerpage.html";
            return;
        }
        

        // Ligne concerant le site (Pour les user B, C, D)  After ::: I w'll do it

        // Enfin stockage en local local Storage(session, user, company)

        LocalStorage.setSession(res.session);
        LocalStorage.setUser(res2.user);
        

        window.location.href = "adminpage.html";
        return;


    }finally{
        set_button_simulating(btn, false);
    }
}


build_auth_page();
slide_in_view();