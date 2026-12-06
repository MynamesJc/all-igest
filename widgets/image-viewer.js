


function create_image_viewer(src = "", name = "", subtitle = "") {
    let ov;
    const close = () => ov.close();

    const content = `
        <div class="image-viewer">
            <div class="viewer-bar">
                ${create_listTitle(
                    `<img class="viewer-avatar" src="${src}" alt="">`,
                    create_simple_text(name, "var(--normal-size)", "#fff", "start", "500"),
                    subtitle ? create_simple_text(subtitle, "var(--small-size)", "rgba(255,255,255,.65)", "start", "") : "",
                    "",
                    create_icon_button(get_icon("close"), "#fff", "transparent", close)
                )}
            </div>
            <div class="viewer-stage">
                <img class="viewer-image" src="${src}" alt="${name}">
            </div>
        </div>
    `;

    ov = create_overlay(content, false, "center");
    ov.style.background = "rgba(0, 0, 0, 0.65)";

    const stage = ov.querySelector(".viewer-stage");
    const img   = ov.querySelector(".viewer-image");

    // clic sur l'image = zoom / dézoom, clic dans le vide = fermer
    img.addEventListener("click", () => stage.classList.toggle("zoomed"));
    stage.addEventListener("click", (e) => { if (e.target === stage) close(); });

    return ov;
}