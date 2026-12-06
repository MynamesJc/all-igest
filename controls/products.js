import { productsService } from "../services/php-services/products.js";
import { LocalStorage } from "./localstorage.js";


export class Products{

    static get owner() {return LocalStorage.getUser()}
    static get company() {return LocalStorage.getCompany()}

    static async getOwnerProductsCategories() {
        const entrepId = Products.company?.entrepId;
        if (!entrepId) return [];

        const r = await productsService.getOwnerProductsCategories(entrepId);
        if (r.status !== "success") {
            console.error(r.message);
            return [];
        }
        return r.ownerProductsCategories ?? [];
    }

    static async getOwnerProducts() {
        const entrepId = Products.company?.entrepId;
        if (!entrepId) return [];

        const r = await productsService.getOwnerProducts(entrepId);
        if (r.status !== "success") {
            console.error(r.message);
            return [];
        }
        return r.ownerProducts ?? [];
    }

    static createProductCard(product, onAdd = () => {}) {
        const image = product.image
            ? `<img src="${product.image}" alt="${product.libelle || ""}" loading="lazy">`
            : `<span class="product-initial">${(product.libelle || "?").charAt(0).toUpperCase()}</span>`;

        const price = `${Number(product.prixUnit || 0).toLocaleString("fr-FR")} XOF`;

        return `
            <div class="product-card" data-product-id="${product.productId}">
                <div class="product-image">${image}</div>

                <div class="product-body">
                    <div class="product-info">
                        <span class="product-name">${product.libelle || "Sans nom"}</span>
                        <span class="product-price">${price}</span>
                    </div>

                    ${create_icon_button(
                        get_icon("add", 18),
                        "#fff",
                        "var(--primary-color)",
                        () => onAdd(product)
                    )}
                </div>
            </div>
        `;
    }

    static createProductGrid(products = [], onAdd = () => {}) {
        if (!products.length) {
            return create_default_content(get_icon("search", 40), "Aucun produit", "Aucun produit dans cette catégorie.");
        }
        return `<div class="product-grid">${products.map(p => Products.createProductCard(p, onAdd)).join("")}</div>`;
    }


}