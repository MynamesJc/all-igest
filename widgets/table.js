const _tables = new WeakMap();
let _table_n = 0;

function create_table(columns = [], rows = [], { className = "", onRowClick = null, empty = "" } = {}) {
    if (!rows.length) return empty;

    const id = `tbl-${++_table_n}`;
    const align = c => c.align ? ` style="text-align:${c.align}"` : "";

    window._tbl = window._tbl || {};
    window._tbl[id] = { rows, onRowClick };

    return `
        <table class="data-table ${className}" id="${id}">
            <thead><tr>${columns.map(c => `<th${align(c)}>${c.label}</th>`).join("")}</tr></thead>
            <tbody class="scrollable-content">
                ${rows.map((r, i) => `
                    <tr data-i="${i}">
                        ${columns.map(c => `<td${align(c)}>${c.render ? c.render(r) : (r[c.key] ?? "—")}</td>`).join("")}
                    </tr>`).join("")}
            </tbody>
        </table>`;
}

document.addEventListener("click", (e) => {
    const tr = e.target.closest(".data-table tbody tr");
    if (!tr) return;

    const table = tr.closest(".data-table");
    const t = window._tbl?.[table.id];
    if (!t?.onRowClick) return;

    table.querySelector(".row-active")?.classList.remove("row-active");
    tr.classList.add("row-active");
    t.onRowClick(t.rows[tr.dataset.i], e);
});