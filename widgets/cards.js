

function create_simpleCard(content, option = {style : ""}){

    return html = `
        <div class="simple-card" style = "${option.style}">
            ${content}
        </div>
    `;
}