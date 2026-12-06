  

function create_default_content(leading = "", title = "", subtitle = "", buttons = [], more = "") {
    return `
        <div class="default-content">
            ${leading ? `<div class="default-content-leading">${leading}</div>` : ""}
            ${title ? `<h3 class="default-content-title">${title}</h3>` : ""}
            ${subtitle ? `<p class="default-content-subtitle">${subtitle}</p>` : ""}
            ${buttons.length ? `<div class="default-content-buttons">${buttons.join("")}</div>` : ""}
            ${more ? `<div class="default-content-more">${more}</div>` : ""}
        </div>
    `;
}