

const _date_handlers = {};
let _date_count = 0;

const DATE_DAYS   = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const DATE_MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

const _pad = (n) => String(n).padStart(2, "0");

const date_iso   = (d) => `${d.getFullYear()}-${_pad(d.getMonth() + 1)}-${_pad(d.getDate())}`;
const date_long  = (d) => `${DATE_DAYS[d.getDay()]}, ${_pad(d.getDate())} ${DATE_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const date_short = (d) => `${_pad(d.getDate())} / ${_pad(d.getMonth() + 1)} / ${d.getFullYear()}`;
const date_clock = ()  => { const n = new Date(); return `${_pad(n.getHours())} : ${_pad(n.getMinutes())}`; };


const date_parse = (iso) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };


function date_value(iso) {
    const n = new Date();
    return `${iso} ${_pad(n.getHours())}:${_pad(n.getMinutes())}:${_pad(n.getSeconds())}`;
}

function create_date_widget(listener = () => {}, initial = new Date()) {
    const id = `date-${++_date_count}`;
    _date_handlers[id] = listener;

    return `
        <div class="date-widget" id="${id}" data-date-widget data-iso="${date_iso(initial)}">
            <div class="date-long">${date_long(initial)}</div>
            <div class="date-row">
                <span class="date-clock">${date_clock()}</span>
                <button type="button" class="date-select" data-date-open>
                    <span class="date-short">${date_short(initial)}</span>
                    ${get_icon("chevron down", 14)}
                </button>
            </div>
        </div>`;
}


const CAL_DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function _cal_html(widgetId, year, month) {
    const selected = document.getElementById(widgetId)?.dataset.iso;
    const today    = date_iso(new Date());
    const offset   = (new Date(year, month, 1).getDay() + 6) % 7;
    const total    = new Date(year, month + 1, 0).getDate();

    let cells = "";
    for (let i = 0; i < offset; i++) cells += `<span class="cal-empty"></span>`;
    for (let d = 1; d <= total; d++) {
        const iso = `${year}-${_pad(month + 1)}-${_pad(d)}`;
        const cls = ["cal-day", iso === today ? "today" : "", iso === selected ? "selected" : ""].join(" ");
        cells += `<button type="button" class="${cls}" data-cal="day" data-iso="${iso}">${d}</button>`;
    }

    return `
        <div class="cal" data-widget="${widgetId}" data-year="${year}" data-month="${month}">
            <div class="cal-head">
                <button type="button" class="cal-nav" data-cal="prev-year">«</button>
                <button type="button" class="cal-nav" data-cal="prev">‹</button>
                <span class="cal-title">${DATE_MONTHS[month]} ${year}</span>
                <button type="button" class="cal-nav" data-cal="next">›</button>
                <button type="button" class="cal-nav" data-cal="next-year">»</button>
            </div>
            <div class="cal-grid cal-weekdays">${CAL_DAYS.map(d => `<span>${d}</span>`).join("")}</div>
            <div class="cal-grid">${cells}</div>
            <div class="cal-foot">
                <button type="button" class="cal-link" data-cal="today">Aujourd'hui</button>
                <button type="button" class="cal-link" data-cal="close">Fermer</button>
            </div>
        </div>`;
}

function _cal_select(widgetId, iso) {
    const widget = document.getElementById(widgetId);
    if (!widget) return;
    const d = date_parse(iso);

    widget.dataset.iso = iso;
    widget.querySelector(".date-long").textContent  = date_long(d);
    widget.querySelector(".date-short").textContent = date_short(d);

    _date_handlers[widgetId]?.(date_value(iso));
}

document.addEventListener("click", (e) => {

    const open = e.target.closest("[data-date-open]");
    if (open) {
        const widget = open.closest("[data-date-widget]");
        const d = date_parse(widget.dataset.iso);
        const overlay = create_overlay(_cal_html(widget.id, d.getFullYear(), d.getMonth()), true, "center", true);
        overlay.classList.add("date-overlay");
        return;
    }


    const btn = e.target.closest("[data-cal]");
    if (!btn) return;

    const cal     = btn.closest(".cal");
    const id      = cal.dataset.widget;
    let year      = +cal.dataset.year;
    let month     = +cal.dataset.month;
    const overlay = cal.closest(".overlay");
    const render  = () => { cal.outerHTML = _cal_html(id, year, month); };

    switch (btn.dataset.cal) {
        case "prev":      month--; if (month < 0)  { month = 11; year--; } render(); break;
        case "next":      month++; if (month > 11) { month = 0;  year++; } render(); break;
        case "prev-year": year--; render(); break;
        case "next-year": year++; render(); break;
        case "day":       _cal_select(id, btn.dataset.iso); overlay.close(); break;
        case "today":     _cal_select(id, date_iso(new Date())); overlay.close(); break;
        case "close":     overlay.close(); break;
    }
});

function get_date_widget_value(id) {
    const el = document.getElementById(id);
    return el ? date_value(el.dataset.iso) : null;
}


setInterval(() => {
    const t = date_clock();
    document.querySelectorAll(".date-clock").forEach(el => { if (el.textContent !== t) el.textContent = t; });
}, 1000);



function formatDate(value, withTime = false){
    if (!value) return "—";
    const d = new Date(String(value).replace(" ", "T"));
    if (isNaN(d)) return "—";
    return d.toLocaleString("fr-FR", withTime
        ? { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }
        : { day: "2-digit", month: "2-digit", year: "numeric" });
}

const format_datetime = (d) => new Date(d.replace(" ", "T")).toLocaleString("fr-FR", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit"
});