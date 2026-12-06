
function create_dropdown(items = []) {
    return `
        <div class="dropdown">
            ${items.map(i =>
                create_icon_text_button(
                    i.icon ? get_icon(i.icon, 16) : "",
                    i.text || "",
                    i.color || "var(--text-light)",
                    "transparent",
                    "start",
                    i.onclick
                )
            ).join("")}
        </div>
    `;
}

let _dropdown_close = null;

function close_dropdown() {
    if (_dropdown_close) _dropdown_close();
}


function show_dropdown(anchor, items = []) {
    close_dropdown();

    const wrapped = items.map(i => ({
        ...i,
        onclick: (e, btn) => { close_dropdown(); i.onclick?.(e, btn); }
    }));

    const wrapper = document.createElement("div");
    wrapper.innerHTML = create_dropdown(wrapped);
    const menu = wrapper.firstElementChild;
    document.body.appendChild(menu);

    const a = anchor.getBoundingClientRect();
    const m = menu.getBoundingClientRect();

    let left = a.right - m.width;
    let top  = a.bottom + 6;
    if (left < 8) left = 8;
    if (top + m.height > window.innerHeight - 8) top = a.top - m.height - 6;

    menu.style.left = `${left}px`;
    menu.style.top  = `${top}px`;
    requestAnimationFrame(() => menu.classList.add("show"));

    const onOutside = (e) => { if (!menu.contains(e.target)) close_dropdown(); };
    const onKey     = (e) => { if (e.key === "Escape") close_dropdown(); };

    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close_dropdown);

    _dropdown_close = () => {
        menu.remove();
        document.removeEventListener("pointerdown", onOutside);
        document.removeEventListener("keydown", onKey);
        window.removeEventListener("resize", close_dropdown);
        _dropdown_close = null;
    };

    return menu;
}