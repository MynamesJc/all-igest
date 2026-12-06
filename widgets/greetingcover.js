import { LocalStorage } from "../controls/localstorage.js";

const escapeHtml = (s = "") =>
    String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ALLIGEST_LOGO = "/all-Igest/assets/images/logo.png";

// Texte et image du cover selon le profil
function getGreetingProfile(user, company) {
    const profile = user?.userProfile;

    // Owner
    if (profile === "A") {
        const name = company?.name || "";
        return {
            title:    "Bienvenue",
            name:     `Owner ${name}`.trim(),
            subtitle: `Chef d'entreprise ${name}`.trim(),
            image:    company?.logoUrl || "",
            initial:  name.charAt(0)
        };
    }

    // Administrateur All-IGest
    if (profile === "E") {
        return {
            title:    "Bienvenue",
            name:     "Administrateur All-IGest",
            subtitle: "CEO eXaude",
            image:    ALLIGEST_LOGO,
            initial:  "A"
        };
    }

    // Personnel : B, C, D
    const firstName = (user?.userName || "").trim().split(/\s+/)[0] || "";
    return {
        title:    "Bienvenue au boulot",
        name:     firstName,
        subtitle: user?.role || "",
        image:    user?.picture || "",
        initial:  firstName.charAt(0)
    };
}

function createGreetingCover() {
    const user    = LocalStorage.getUser();
    const company = LocalStorage.getCompany();
    const g       = getGreetingProfile(user, company);

    const name     = escapeHtml(g.name);
    const subtitle = escapeHtml(g.subtitle);
    const initial  = escapeHtml((g.initial || "").toUpperCase());

    const avatar = g.image
        ? `<img src="${escapeHtml(g.image)}" alt="${name}">`
        : `<span class="greeting-initial">${initial}</span>`;

    const html = `
        <div class="greeting-cover" id="greeting-cover">
            <h1 class="greeting-title">${escapeHtml(g.title)}${name ? `, <span class="accent-text">${name}</span>` : ""}</h1>
            ${subtitle ? `<p class="greeting-role">${subtitle}</p>` : ""}
            <div class="greeting-avatar">${avatar}</div>
            <div class="greeting-loader">
                <span class="greeting-spinner"></span>
                <span>Chargement de vos données...</span>
            </div>
        </div>
    `;

    document.body.insertAdjacentHTML("beforeend", html);
    return document.getElementById("greeting-cover");
}

async function startGreeting(loader = async () => {}, minDuration = 5000) {
    const cover = createGreetingCover();
    requestAnimationFrame(() => cover.classList.add("show"));

    await Promise.all([
        loader(),
        new Promise(resolve => setTimeout(resolve, minDuration))
    ]);

    cover.classList.remove("show");
    setTimeout(() => cover.remove(), 1000);
}

await startGreeting(async () => {
});