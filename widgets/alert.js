function create_alert(title = "", subtitle = "", cancelText = "Annuler", confirmText = "Confirmer") {
    return new Promise((resolve) => {
        let ov;
        let done = false;

        const finish = (value) => {
            if (done) return;
            done = true;
            document.removeEventListener("keydown", onKey);
            ov.close();
            resolve(value);
        };

        const onKey = (e) => {
            if (e.key === "Escape") finish(false);
        };

        const content = `
            <div class="alert-box">
                ${create_listTitle(
                    get_icon("check circle", 28),
                    create_simple_text(title, "var(--normal-size)", "var(--dark-color)", "start", "600"),
                    create_simple_text(subtitle, "var(--small-size)", "var(--text-color)", "start", "")
                )}
                <div class="alert-actions">
                    ${create_simple_button(cancelText, "var(--text-color)", "var(--surface-hover)", "100%", () => finish(false))}
                    ${create_simple_button(confirmText, "#fff", "var(--primary-color)", "100%", () => finish(true))}
                </div>
            </div>
        `;

        ov = create_overlay(content, true, "center", false);
        ov.addEventListener("pointerdown", (e) => {
            if (e.target === ov) finish(false);
        });
        document.addEventListener("keydown", onKey);
    });
}
