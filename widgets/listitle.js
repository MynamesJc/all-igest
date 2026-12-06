

function create_listTitle(leading = "", title = "", subtitle = "", more = "", trailing = "", implyLeading = false) {
    const back = (implyLeading && is_compact())
    ? create_icon_button(get_icon("arrow back"), "var(--dark-color)", "transparent", () => close_right_content())
    : "";

    const lead = implyLeading ? `${back}${leading}` : leading;

    return `
        <div class="list-title">
            ${lead ? `<div class="list-title-leading">${lead}</div>` : ""}
            <div class="list-title-body">
                ${title ? `<span class="list-title-title">${title}</span>` : ""}
                ${subtitle ? `<span class="list-title-subtitle">${subtitle}</span>` : ""}
                ${more ? `<span class="list-title-more">${more}</span>` : ""}
            </div>
            ${trailing ? `<div class="list-title-trailing">${trailing}</div>` : ""}
        </div>
    `;
}

