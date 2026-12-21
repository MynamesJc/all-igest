

const _input_handlers = {};
let _input_count = 0;


const INPUT_FILTERS = {
    tel: (v) => v.replace(/[^\d+\s]/g, ""),
    ifu: (v) => v.replace(/\D/g, "").slice(0, 13)
};


function create_default_input(hint_text = "", listener = () => {}, type = "text", accept = "image/*", value = "") {
    const id = `input-${++_input_count}`;
    _input_handlers[id] = listener;

    if (type === "file") {
        return `
            <label class="default-input file-input" for="${id}" data-placeholder="${hint_text}">
                <input type="file" id="${id}" class="file-native" data-input accept="${accept}">
                <span class="file-name">${hint_text}</span>
                <i class="fa-solid fa-plus file-plus"></i>
                <span class="file-preview"></span>
            </label>`;
    }

    const filter = INPUT_FILTERS[type] ? ` data-filter="${type}"` : "";
    return `<input type="${type}" id="${id}" class="default-input" data-input${filter} value="${value ?? ""}" placeholder="${hint_text}" autocomplete="off">`;
}





// Code input

function create_code_input(length = 6, listener = () => {}) {
    const id = `code-${++_input_count}`;
    _input_handlers[id] = listener;

    const boxes = Array.from({ length }, (_, i) =>
        `<input type="text" class="code-box" maxlength="1" autocomplete="off" aria-label="Caractère ${i + 1}">`
    ).join("");

    return `<div class="code-input" id="${id}">${boxes}</div>`;
}


const code_boxes = (group) => [...group.querySelectorAll(".code-box")];
const code_value = (group) => code_boxes(group).map(b => b.value).join("");
const code_clean = (str) => str.toUpperCase().replace(/[^A-Z0-9]/g, "");
const code_notify = (group, e) => _input_handlers[group.id]?.(code_value(group), e);


document.addEventListener("input", (e) => {
    const box = e.target.closest(".code-box");
    if (!box) return;

    box.value = code_clean(box.value);
    if (box.value && box.nextElementSibling) box.nextElementSibling.focus();
    code_notify(box.closest(".code-input"), e);
});


document.addEventListener("keydown", (e) => {
    const box = e.target.closest(".code-box");
    if (!box) return;

    if (e.key === "Backspace" && !box.value && box.previousElementSibling) {
        box.previousElementSibling.focus();
    } else if (e.key === "ArrowLeft"  && box.previousElementSibling) {
        box.previousElementSibling.focus();
    } else if (e.key === "ArrowRight" && box.nextElementSibling) {
        box.nextElementSibling.focus();
    }
});


document.addEventListener("focusin", (e) => {
    if (e.target.closest(".code-box")) e.target.select();
});


document.addEventListener("paste", (e) => {
    const box = e.target.closest(".code-box");
    if (!box) return;
    e.preventDefault();

    const group = box.closest(".code-input");
    const boxes = code_boxes(group);
    const start = boxes.indexOf(box);
    const chars = code_clean(e.clipboardData.getData("text"));

    chars.slice(0, boxes.length - start).split("").forEach((c, i) => { boxes[start + i].value = c; });
    boxes[Math.min(start + chars.length, boxes.length - 1)].focus();
    code_notify(group, e);
});



function create_simple_input(hint_text = "Rechercher", background = "", listener = () => {}, icon = "search", value = "", type = "text") {
    const id = `input-${++_input_count}`;
    _input_handlers[id] = listener;
    const style = `background : ${background};`;
    const min = type === "number" ? ` min="0"` : "";

    return `
        <label class="simple-input" for="${id}" style=" ${style}">
            ${icon ? get_icon(icon) : ""}
            <input type="${type}" id="${id}" data-input${min} value="${value ?? ""}" placeholder="${hint_text}" autocomplete="off">
        </label>
    `;
}


function create_select_input(hint_text = "Sélectionner", options = [], listener = () => {}, value = "") {
    const id = `input-${++_input_count}`;
    _input_handlers[id] = listener;

    const current = String(value ?? "");

    const opts = options
        .map(o => Array.isArray(o) ? o : [o, o])
        .map(([val, label]) => `<option value="${val}" ${String(val) === current ? "selected" : ""}>${label}</option>`)
        .join("");

    return `
        <label class="select-input" for="${id}">
            <select id="${id}" data-input>
                <option value="" disabled ${current ? "" : "selected"}>${hint_text}</option>
                ${opts}
            </select>
            ${get_icon("chevron down", 16)}
        </label>
    `;
}


function create_field(label = "", input = "") {
    return `
        <div class="field">
            <span class="field-label">${label}</span>
            ${input}
        </div>
    `;
}




function create_photo_input(hint_text = "Ajouter une photo", listener = () => {}, src = "") {
    const id = `input-${++_input_count}`;
    _input_handlers[id] = listener;

    return `
        <label class="photo-input ${src ? "has-file" : ""}" for="${id}" data-placeholder="${hint_text}">
            <input type="file" id="${id}" class="file-native" data-input accept="image/*">
            <span class="photo-box">
                <span class="photo-icon">${get_icon("image", 40)}</span>
                <img class="photo-preview" ${src ? `src="${src}"` : ""} alt="">
            </span>
            <span class="photo-text">${src ? "Changer la photo" : hint_text}</span>
        </label>
    `;
}

function update_photo_input(input) {
    const label   = input.closest(".photo-input");
    const preview = label.querySelector(".photo-preview");
    const text    = label.querySelector(".photo-text");
    const file    = input.files[0];

    if (label._url) {
        URL.revokeObjectURL(label._url);
        label._url = null;
    }

    if (!file) {
        preview.removeAttribute("src");
        text.textContent = label.dataset.placeholder;
        label.classList.remove("has-file");
        return;
    }

    label._url = URL.createObjectURL(file);
    preview.src = label._url;
    text.textContent = "Changer la photo";
    label.classList.add("has-file");
}

function update_file_input(input) {
    const label   = input.closest(".file-input");
    const name    = label.querySelector(".file-name");
    const preview = label.querySelector(".file-preview");
    const file    = input.files[0];

    if (label._url) {
        URL.revokeObjectURL(label._url);
        label._url = null;
    }

    if (!file) {
        name.textContent = label.dataset.placeholder;
        label.classList.remove("has-file");
        preview.innerHTML = "";
        return;
    }

    name.textContent = file.name;
    label.classList.add("has-file");

    if (file.type.startsWith("image/")) {
        label._url = URL.createObjectURL(file);
        preview.innerHTML = `<img src="${label._url}" alt="">`;
    } else {
        preview.innerHTML = `<i class="fa-solid fa-file"></i>`;
    }
}

