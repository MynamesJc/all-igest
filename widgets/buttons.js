const _button_handlers = {};
let _button_count = 0;

//const SPINNER = `<i class="fa-solid fa-spinner fa-spin btn-spinner"></i>`;

function create_simple_button(text = "", color = "", forground = "", width = "", onclick = null, onSimulating = false) {
    const id = `simple-btn-${++_button_count}`;

    if (typeof onclick === "function") _button_handlers[id] = onclick;

    const style = ` style="background:${forground}; color : ${color}; width : ${width}"`;
    const cls   = `simple-button${onSimulating ? " simulating" : ""}`;

    return `<button class="${cls}" id="${id}"${style} data-btn><span class="btn-label">${text}</span>${SPINNER}</button>`;
}



function create_icon_button(icon = "", color = "", forground = "", onclick = null, onSimulating = false, options = {absolute: false, top : null, right : null, left : null }) {
    const id = `icon-btn-${++_button_count}`;

    if (typeof onclick === "function") _button_handlers[id] = onclick;

    const style = ` style="background:${forground}; color : ${color}; position : ${options.absolute ? "absolute" : ""}; top : ${options.top}; right : ${options.right}; left : ${options.left};"`;
    const cls   = `icon-button${onSimulating ? " simulating" : ""}`;

    return `<div class="${cls}" id="${id}"${style} data-btn><span class="btn-label">${icon}</span>${SPINNER}</div>`;
}



function create_icon_text_button(icon = "", text = "", color = "", forground = "", align = "start", onclick = null, onSimulating = false) {
    const id = `icon-text-btn-${++_button_count}`;

    if (typeof onclick === "function") _button_handlers[id] = onclick;

    const style = ` style="background:${forground}; color:${color}; justify-content:${align}; text-align: ${align};"`;
    const cls   = `icon-text-button${onSimulating ? " simulating" : ""}`;

    return `<button class="${cls}" id="${id}"${style} data-btn>
        <span class="btn-label">${icon}<span class="btn-text">${text}</span></span>${SPINNER}
    </button>`;
}



function set_button_simulating(btn, value) {
    const el = typeof btn === "string" ? document.getElementById(btn) : btn;
    if (el) el.classList.toggle("simulating", !!value);
}



document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-btn]");
    if (!btn || btn.classList.contains("simulating")) return; 
    if (_button_handlers[btn.id]) _button_handlers[btn.id](e, btn);
});