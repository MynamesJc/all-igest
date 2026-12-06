

function create_notify(title = "", subtitle = "", position = "top-right") {
    const spinner = `<i class="fa-solid fa-spinner fa-spin notify-spinner"></i>`;
    const okIcon  = `<span class="notify-ok">${get_icon("check circle", 24)}</span>`;
    const koIcon  = `<span class="notify-ko">${get_icon("x circle", 24)}</span>`;

    const render = (leading, t, s) => `
        <div class="notify-box">
            ${create_listTitle(
                leading,
                create_simple_text(t, "var(--middle-size)", "var(--dark-color)", "start", "600"),
                s ? create_simple_text(s, "var(--normal-size)", "var(--text-color)", "start", "") : ""
            )}
        </div>
    `;

    const ov  = create_overlay(render(spinner, title, subtitle), true, position, false);
    const box = ov.querySelector(".overlay-content");
    ov.classList.add("overlay-notify");

    const startedAt = Date.now();
    const MIN_SPINNER = 700;
    let closed = false;
    let timer = null;

    const close = () => {
        if (closed) return;
        closed = true;
        clearTimeout(timer);
        ov.close();
    };

    const show = (leading, t, s, autoClose = 0) => {
        if (closed) return;
        box.innerHTML = render(leading, t, s);
        clearTimeout(timer);
        if (autoClose) timer = setTimeout(close, autoClose);
    };

    const afterMinDelay = (fn) => {
        const remaining = MIN_SPINNER - (Date.now() - startedAt);
        if (remaining > 0) setTimeout(fn, remaining);
        else fn();
    };

    return {
        update:  (t, s) => show(spinner, t, s),
        success: (t, s) => afterMinDelay(() => show(okIcon, t, s, 2000)),
        error:   (t, s) => afterMinDelay(() => show(koIcon, t, s, 3500)),
        warn:    (t, s) => show(koIcon, t, s, 3000),
        close
    };
}