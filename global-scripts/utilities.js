
function format_number(n) {
    return Number(n || 0).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ");
}