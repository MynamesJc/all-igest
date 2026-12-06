
const nav_registry = {};
let nav_counter = 0;

function create_navTextButtons(items = [], active = 0, option = {style : ""}) {
    const id = `nav-${++nav_counter}`;
    nav_registry[id] = items.map(i => i[1]);

    return `
        <nav class="nav-text-buttons" data-nav="${id}" style = "${option.style}">
            ${items.map(([text], i) => `
                <button class="nav-text-btn ${i === active ? "active" : ""}" data-index="${i}">
                    ${create_simple_text(text, "var(--small-size)", "", "center", "600")}
                </button>
            `).join("")}
        </nav>
    `;
}


document.addEventListener("click", e => {
    const btn = e.target.closest(".nav-text-btn");
    if (!btn) return;

    const nav = btn.closest(".nav-text-buttons");
    nav.querySelectorAll(".nav-text-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");

    nav_registry[nav.dataset.nav]?.[btn.dataset.index]?.();
});