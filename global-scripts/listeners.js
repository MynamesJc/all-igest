
const _member_handlers = {};
const _member_data = {};
let _member_count = 0;

export function register_memberTable(data, listener) {
    const id = `members-${++_member_count}`;
    _member_data[id] = data;         
    _member_handlers[id] = listener;
    return id;
}

document.addEventListener("click", e => {
    const tr = e.target.closest(".members-table tbody tr");
    if (!tr) return;

    const table = tr.closest(".members-table");
    //console.log("clic :", table.id, tr.dataset.userId, _member_data[table.id]);

    const member = _member_data[table.id]?.get(tr.dataset.userId);
    if (!member) return;

    table.querySelectorAll("tbody tr").forEach(r => r.classList.toggle("selected", r === tr));
    _member_handlers[table.id]?.(member, e);
});



document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-viewer-src]");
    if (!el) return;
    e.preventDefault();    
    e.stopPropagation();
    create_image_viewer(el.dataset.viewerSrc, el.dataset.viewerName, el.dataset.viewerSubtitle);
});


document.addEventListener("input", (e) => {
    const input = e.target.closest("[data-input]");
    if (!input) return;

    if (input.type === "file") {
        if (input.closest(".photo-input")) {
            update_photo_input(input);
        } else {
            update_file_input(input);
        }
        _input_handlers[input.id]?.(input.files[0] ?? null, e);
        return;
    }

    const filter = INPUT_FILTERS[input.dataset.filter];
    if (filter) input.value = filter(input.value);

    _input_handlers[input.id]?.(input.value, e);
});
