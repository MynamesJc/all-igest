

import { LocalStorage } from "../controls/localstorage.js";

const loadScript = (src) => new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = reject;
    document.head.appendChild(s);
});

const LIBS = {
    barcode: "https://cdnjs.cloudflare.com/ajax/libs/jsbarcode/3.11.6/JsBarcode.all.min.js",
    pdf:     "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js",
};

export class ReceiptPopup {

    
    static showReceipt(order, items = []) {
        const fmt = n => (n ?? 0).toLocaleString("fr-FR");
        const company = LocalStorage.company;
        const user = LocalStorage.connectedUser;

        if (!items.length) {
            create_notify().warn("Attention !", `Aucun article ajouté à la commande ${order.cmdId}`);
            return;
        }


        const grouped = {};
        items.forEach(i => {
            if (grouped[i.productId]) grouped[i.productId].qty += i.qty;
            else grouped[i.productId] = { ...i };
        });
        const lines = Object.values(grouped);
        const total = lines.reduce((s, i) => s + i.price * i.qty, 0);

        let ov;
        const close = () => ov.close();
        const ticket = () => ov.querySelector(".receipt");

        const print = () => {
            const frame = document.createElement("iframe");
            frame.style.cssText = "position:fixed;width:0;height:0;border:0;";
            document.body.appendChild(frame);

            const doc = frame.contentDocument;
            const styles = [...document.querySelectorAll("link[rel=stylesheet], style")].map(s => s.outerHTML).join("");
            doc.open();
            doc.write(`<html><head>${styles}
                <style>@page{size:80mm auto;margin:0} body{margin:0;background:#fff} .receipt{box-shadow:none;width:80mm}</style>
                </head><body>${ticket().outerHTML}</body></html>`);
            doc.close();

            setTimeout(() => {
                frame.contentWindow.focus();
                frame.contentWindow.print();
                setTimeout(() => frame.remove(), 1000);
            }, 400);
        };

        const download = async () => {
            await loadScript(LIBS.pdf);
            const el = ticket();
            const heightMm = el.offsetHeight * 0.2646 + 6;
            html2pdf().set({
                margin: 0,
                filename: `facture-${order.cmdId}.pdf`,
                html2canvas: { scale: 2 },
                jsPDF: { unit: "mm", format: [80, heightMm] }
            }).from(el).save();
        };

        const content = `
            <div class="receipt-popup popup">
                <div class="popup-header">
                    ${create_listTitle(
                        "",
                        create_simple_text(order.clientName || "Client", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text(`CMD N° ${order.cmdId}`, "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        `<div class="dflex-start-1">
                            ${create_icon_button(get_icon("printer", 18), "var(--dark-color)", "transparent", print)}
                            ${create_icon_button(get_icon("download", 18), "var(--dark-color)", "transparent", download)}
                            ${create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)}
                        </div>`
                    )}
                </div>

                <div class="popup-body scrollable-content">
                    <div class="receipt">
                        <div class="receipt-head">
                            <div>
                                <h3>Reçu</h3>
                                <small>Ticket de caisse</small>
                            </div>
                            <div class="receipt-meta">
                                <b>N° ${order.cmdId}</b>
                                <span>${user?.userName ?? ""}</span>
                            </div>
                        </div>

                        <div class="receipt-company">
                            ${company?.logo
                                ? `<img src="${company.logoUrl}" alt="">`
                                : `<div class="receipt-brand">
                                    <svg class="brand-arc" viewBox="0 -10 300 80" aria-label="${company?.name ?? ""}">
                                        <defs>
                                            <path id="brand-curve" d="M 30 100 A 120 80 0 0 1 270 100" />
                                        </defs>
                                        <text>
                                            <textPath href="#brand-curve" startOffset="50%" text-anchor="middle">
                                                ${company?.name ?? ""}
                                            </textPath>
                                        </text>
                                    </svg>
                                    ${company?.subtitle ? `<small>${company.subtitle}</small>` : ""}
                                </div>`}
                            ${company?.ifu ? `<span class="receipt-muted">IFU : ${company.ifu}</span>` : ""}
                            ${company?.adresse ? `<span class="receipt-muted">${company.adresse}</span>` : ""}
                        </div>

                        <div class="receipt-date">DATE : ${formatDate(order.orderDate, true)}</div>

                        <div class="receipt-lines">
                            ${lines.map(i => `
                                <div class="receipt-line">
                                    <b>${i.name}</b>
                                    <div>
                                        <span>${fmt(i.price)} XOF X ${String(i.qty).padStart(2, "0")}</span>
                                        <span>${fmt(i.price * i.qty)} XOF</span>
                                    </div>
                                </div>`).join("")}
                        </div>

                        <div class="receipt-total"><span>TOTAL</span><span>${fmt(total)} XOF</span></div>

                        <svg class="receipt-barcode"></svg>

                        <p class="receipt-thanks">MERCI A VOUS !</p>

                        <div class="receipt-foot">
                            <span>TEL : ${company?.tel ?? ""}</span>
                            <span>${company?.website ?? ""}</span>
                        </div>
                    </div>
                </div>

            </div>
        `;

        ov = create_overlay(content, true, "center");
        ReceiptPopup.renderBarcode(ov, order.cmdId);
        return ov;
    }

    static async renderBarcode(ov, value) {
        await loadScript(LIBS.barcode);
        JsBarcode(ov.querySelector(".receipt-barcode"), String(value), {
            format: "CODE128",
            displayValue: false,
            height: 50,
            margin: 0
        });
    }
}