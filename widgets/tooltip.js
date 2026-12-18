

let tip, current;

const ensure = () => tip ||= Object.assign(document.body.appendChild(document.createElement("div")), {
    className: "tooltip",
    role: "tooltip"
});

function hide() {
    current = null;
    tip?.classList.remove("show");
}

function show(el) {
    const text = el.dataset.tooltip;
    if (!text) return;

    current = el;
    const t = ensure();
    t.textContent = text;

    const r = el.getBoundingClientRect();
    const w = t.offsetWidth, h = t.offsetHeight;
    const gap = 8, margin = 8;


    let pos = el.dataset.tooltipPos || "bottom";
    if (pos === "bottom" && r.bottom + gap + h > innerHeight) pos = "top";
    if (pos === "top" && r.top - gap - h < 0) pos = "bottom";

    const cx = r.left + r.width / 2;
    const left = Math.min(Math.max(cx - w / 2, margin), innerWidth - w - margin);
    const top = pos === "bottom" ? r.bottom + gap : r.top - gap - h;

    t.style.left = `${left}px`;
    t.style.top = `${top}px`;
    t.style.setProperty("--arrow-x", `${cx - left}px`); 
    t.dataset.pos = pos;
    t.classList.add("show");
}

function init_tooltips() {
    const onEnter = e => {
        const el = e.target.closest?.("[data-tooltip]");
        if (!el) return hide();
        if (el !== current) show(el);
    };

    document.addEventListener("mouseover", onEnter);
    document.addEventListener("focusin", onEnter);
    document.addEventListener("focusout", hide);
    document.addEventListener("mousedown", hide);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
}

init_tooltips();