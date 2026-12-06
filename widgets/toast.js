

export class Toast {
    static #timer = null;

    static #ICONS = {
        success: "check circle",
        failure: "x circle"
    };

    static snackbar(text = "", { position = "bottom", icon = "", state = "success", duration = 3000 } = {}) {
        Toast.#remove();
        // toast.js, première ligne de snackbar
    console.log("Toast.snackbar appelé", text);

        const bar = document.createElement("div");
        bar.id = "snackbar";
        bar.className = `snackbar snackbar-${position} snackbar-${state}`;
        bar.setAttribute("role", "alert");
        bar.innerHTML = `
            ${get_icon(icon || Toast.#ICONS[state] || Toast.#ICONS.success)}
            <span>${text}</span>
            <button type="button" class="snackbar-close" aria-label="Fermer">${get_icon("close", 16)}</button>
        `;
        document.body.appendChild(bar);

        bar.querySelector(".snackbar-close").addEventListener("click", () => Toast.#dismiss(bar));

        requestAnimationFrame(() => bar.classList.add("show"));

        Toast.#timer = setTimeout(() => Toast.#dismiss(bar), duration);
    }

    static success(text, options = {}) {
        Toast.snackbar(text, { ...options, state: "success" });
    }

    static failure(text, options = {}) {
        Toast.snackbar(text, { ...options, state: "failure" });
    }

    static #dismiss(bar) {
        clearTimeout(Toast.#timer);
        bar.classList.remove("show");
        setTimeout(() => bar.remove(), 300);
    }

    static #remove() {
        clearTimeout(Toast.#timer);
        document.getElementById("snackbar")?.remove();
    }
}