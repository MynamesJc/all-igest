
 
function create_simple_text(texte = "", size = "", color = "", text_align = "start", font_weight = "", width = "", line_height = "", underline = false) {
    const style = [
        size        && `font-size:${size}`,
        color       && `color:${color}`,
        text_align  && `text-align:${text_align}`,
        font_weight && `font-weight:${font_weight}`,
        width       && `width:${width};display:inline-block`,
        line_height && `line-height:${line_height}`,
        underline && ` text-decoration :underline 1px solid ;  text-underline-offset: 3px;`,
        
    ].filter(Boolean).join(";");

    return `<span class="text" style="${style}">${texte}</span>`;
}

function create_links_text(items = [], size = "", color = "", text_align = "start", font_weight = "", width = "", line_height = "") {
    const content = items
        .map(({ normalText = "", linkText = "", url = "#" }) =>
            [normalText, linkText && `<a class="text-link" href="${url}">${linkText}</a>`]
                .filter(Boolean)
                .join(" ")
        )
        .join(" ");

    return create_simple_text(content, size, color, text_align, font_weight, width, line_height);
}