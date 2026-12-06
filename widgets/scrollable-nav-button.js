

const scrollNavRegistry = new Map();
let scrollNavCount = 0;


function create_scrollable_nav_button(items = [], onSelect = () => {}, active = "") {
    const id = `scroll-nav-${++scrollNavCount}`;
    const current = active || items[0]?.[0];

    scrollNavRegistry.set(id, onSelect);
    
    requestAnimationFrame(() => init_scrollable_nav(id));

    return `
        <div class="scroll-nav" id="${id}">
            <button class="scroll-nav-arrow left" type="button" data-dir="-1" aria-label="Précédent">
                ${get_icon("chevron down", 16)}
            </button>

            <div class="scroll-nav-track">
                ${items.map(([value, text]) => `
                    <button class="scroll-nav-item ${String(value) === String(current) ? "active" : ""}"
                            type="button" data-value="${value}">${text}</button>
                `).join("")}
            </div>

            <button class="scroll-nav-arrow right" type="button" data-dir="1" aria-label="Suivant">
                ${get_icon("chevron down", 16)}
            </button>
        </div>
    `;
}

function init_scrollable_nav(id) {
    const root = document.getElementById(id);
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";

    const track = root.querySelector(".scroll-nav-track");

    const updateArrows = () => {
        const max = track.scrollWidth - track.clientWidth;
        root.classList.toggle("can-left",  track.scrollLeft > 1);
        root.classList.toggle("can-right", track.scrollLeft < max - 1);
    };

    track.addEventListener("scroll", updateArrows);
    window.addEventListener("resize", updateArrows);

    root.addEventListener("click", (e) => {
        const arrow = e.target.closest(".scroll-nav-arrow");
        if (arrow) {
            track.scrollBy({ left: Number(arrow.dataset.dir) * track.clientWidth * 0.6, behavior: "smooth" });
            return;
        }

        const item = e.target.closest(".scroll-nav-item");
        if (!item) return;

        root.querySelectorAll(".scroll-nav-item").forEach(i => i.classList.remove("active"));
        item.classList.add("active");
        item.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });

        scrollNavRegistry.get(id)?.(item.dataset.value);
    });

    updateArrows();
}