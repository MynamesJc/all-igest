

function build_layout() {

    return `
        <div class="layout">
            <aside class="layout-aside" id="layout-aside"></aside>
            <main class="layout-main" id="layout-main"></main>
            <div class="layout-right" id="layout-right"></div>
        </div>
    `;
    
}

function close_layout(id){
    if(id == "layout-aside") document.getElementById(`${id}`).style.display = "none";
    if(id == "layout-main") document.getElementById(`${id}`).style.display = "none";
    if(id == "layout-right") document.getElementById(`${id}`).style.display = "none";
}
function display_layout(id){
    if(id == "layout-aside") document.getElementById(`${id}`).style.display = "flex";
    if(id == "layout-main") document.getElementById(`${id}`).style.display = "flex";
    if(id == "layout-right") document.getElementById(`${id}`).style.display = "flex";
}


function open_right_content() {
    document.querySelector(".right-content")?.classList.add("open");
}

function close_right_content() {
    document.querySelector(".right-content")?.classList.remove("open");
}


document.addEventListener("pointerdown", (e) => {
    if (!is_compact()) return;

    const panel = document.querySelector(".right-content.open");
    if (!panel) return;

    if (panel.contains(e.target)) return;
    if (e.target.closest(".overlay, .dropdown")) return;
    if (e.target.closest("tr[data-user-id]")) return;

    close_right_content();
});


function toggle_right_content() {
    document.querySelector(".right-content")?.classList.toggle("open");
}

function is_compact() {
    return window.matchMedia("(max-width: 1473px)").matches;
}


function clear_right_content() {
    document.querySelector(".layout-main > .right-content")?.remove();
}