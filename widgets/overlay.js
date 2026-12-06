
const _overlay_stack = [];
let _overlay_z = 1000;

document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const top = [..._overlay_stack].reverse().find(o => o._closeOnEsc);
    if (top) top.close();
});

function create_overlay(content = "", hasBg = true, contentPosition = "center", closeOnOutside = true, closeOnEsc = closeOnOutside) {
    const overlay = document.createElement("div");
    overlay.className = `overlay overlay-${contentPosition} ${hasBg ? "overlay-bg" : ""}`;
    overlay.innerHTML = `<div class="overlay-content ">${content}</div>`;
    overlay.style.zIndex = ++_overlay_z;
    overlay._closeOnEsc = closeOnEsc;

    let closed = false;

    const close = () => {
        if (closed) return;
        closed = true;

        const index = _overlay_stack.indexOf(overlay);
        if (index !== -1) _overlay_stack.splice(index, 1);

        overlay.classList.remove("show");
        setTimeout(() => overlay.remove(), 300);
    };

    if (closeOnOutside) {
        overlay.addEventListener("pointerdown", (e) => {
            if (e.target === overlay || e.target.classList.contains("overlay-content")) close();
        });
    }

    _overlay_stack.push(overlay);
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("show"));

    overlay.close = close;
    return overlay;
}