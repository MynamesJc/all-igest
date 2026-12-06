

function create_links_footer(leftpart = {}, middle = [], rightpart = {}) {
    const part = (p) => (p && p.text ? `<a href="${p.link ?? '#'}">${p.text}</a>` : "");

    const middleContent = middle
        .map(el => `<a href="${el.link}">${el.text}</a>`)
        .join("");

    return `
        <footer class="links-footer" >
            <div class="leftpart">${part(leftpart)}</div>
            <div class="middle">${middleContent}</div>
            <div class="rightpart">${part(rightpart)}</div>
        </footer>
    `;
}