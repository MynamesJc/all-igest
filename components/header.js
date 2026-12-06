



function create_app_bar(leading = "", middle = "", actions = "", options = {position : "fixed", top : "", left : "", background: ""}) {
    const render = (content) => (Array.isArray(content) ? content.join("") : content);
    const style = `style = "position : ${options.position}; top : ${options.top}; left : ${options.left}; background: ${options.background}; "`;
    return `
        <header class="app-bar slide-in" ${style}>
            <div class="app-bar_leading">${render(leading)}</div>
            <div class="app-bar_middle">${render(middle)}</div>
            <div class="app-bar_actions">${render(actions)}</div>
        </header>
    `;
}

function mount_app_bar(selector, leading, middle, actions) {
    const target = document.querySelector(selector);
    if (target) target.innerHTML = create_app_bar(leading, middle, actions);
}