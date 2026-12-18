
import { Products } from "../controls/products.js";
import { Inventories } from "../controls/inventories.js";
import { Event } from "../controls/events.js";

export class ProductPopup {
    static showAddProduct() { return ProductPopup.open_product_form(); }
    static showEditProduct(product) { return ProductPopup.open_product_form(product); }

    static async open_product_form(product = null) {
        const editing = !!product;

        const data = editing ? {
            categoryId: product.categoryId,
            productId:  product.productId,
            libelle:    product.libelle,
            prixUnit:   product.prixUnit,
            preview:    product.image,
            file:       null
        } : {};

        const cat = {};
        const items = [];
        let editItem = null;
        let catEdit = null;
        let seq = 0;
        let ov;

        let categories = await Products.getOwnerProductsCategories();
        let options = categories.map(c => [c.categoryId, c.libelle]);

        const warn = (msg) => create_notify().warn("Attention !", msg);
        const isComplete = () => data.libelle && data.prixUnit && data.categoryId;
        const set = (key) => (value) => { data[key] = value; };
        const setCat = (key) => (value) => { cat[key] = value; };
        const close = () => ov.close();
        const root = () => document.querySelector(".add-product-popup");

        const onPhoto = (value, e) => {
            const file = e?.target?.files?.[0] ?? null;
            data.file = file;
            data.preview = file ? URL.createObjectURL(file) : null;
        };

        const renderPhoto = () => {
            const holder = root().querySelector(".popup-photo");
            if (holder) holder.innerHTML = create_photo_input("Ajouter une image du produit", onPhoto, data.preview ?? "");
        };

        const fillInputs = () => {
            const select = root().querySelector("select");
            const name = root().querySelector("input[type='text']");
            const price = root().querySelector("input[type='number']");
            if (select) select.value = data.categoryId ?? "";
            if (name) name.value = data.libelle ?? "";
            if (price) price.value = data.prixUnit ?? "";
            renderPhoto();
        };

        const renderActionBtn = () => {
            const holder = root().querySelector(".product-action");
            if (!holder) return;
            holder.innerHTML = create_simple_button(
                editItem !== null ? "Modifier la ligne" : "Ajouter",
                "var(--text-color)",
                "var(--surface-hover)",
                "auto",
                appendProduct
            );
        };

        const resetForm = () => {
            const categoryId = data.categoryId;
            Object.keys(data).forEach(k => delete data[k]);
            data.categoryId = categoryId;
            editItem = null;
            fillInputs();
            renderActionBtn();
        };

        const renderItems = () => {
            const container = root().querySelector(".product-items");
            if (!container) return;
            container.innerHTML = "";

            items.forEach(p => {
                const category = categories.find(c => c.categoryId == p.categoryId);
                const html = create_listTitle(
                    `<span class="relative-content"><img class="inventory-img" src="${p.preview ?? ""}" alt=""></span>`,
                    create_simple_text(p.libelle, "var(--normal-size)", "var(--dark-color)", "start", "600"),
                    create_simple_text(`${format_number(p.prixUnit)} XOF • ${category?.libelle ?? ""}`, "var(--small-size)", "var(--text-color)", "start", "500"),
                    "",
                    `<div class="dflex-start-1 jce aic w-100">
                        ${create_icon_button(get_icon("edit", 15), "var(--text-color)", "", () => editProduct(p.tid))}
                        ${create_icon_button(get_icon("trash", 15), "var(--danger-color)", "", () => popProduct(p.tid))}
                    </div>`
                );
                container.insertAdjacentHTML("beforeend", html);
            });
        };

        const appendProduct = () => {
            if (!isComplete()) return warn("La catégorie, le nom et le prix sont requis.");

            const item = {
                tid:        editItem ?? ++seq,
                categoryId: data.categoryId,
                libelle:    data.libelle,
                prixUnit:   data.prixUnit,
                file:       data.file ?? null,
                preview:    data.preview ?? null
            };

            if (editItem !== null) {
                const i = items.findIndex(p => p.tid === editItem);
                if (i >= 0) items[i] = item;
            } else {
                items.push(item);
            }

            resetForm();
            renderItems();
        };

        const popProduct = (tid) => {
            const i = items.findIndex(p => p.tid === tid);
            if (i >= 0) items.splice(i, 1);
            if (editItem === tid) resetForm();
            renderItems();
        };

        const editProduct = (tid) => {
            const item = items.find(p => p.tid === tid);
            if (!item) return;

            editItem = item.tid;
            data.categoryId = item.categoryId;
            data.libelle = item.libelle;
            data.prixUnit = item.prixUnit;
            data.file = item.file;
            data.preview = item.preview;

            fillInputs();
            renderActionBtn();
        };

        const submit = async () => {
            if (editing) {
                if (!isComplete()) return warn("La catégorie, le nom et le prix sont requis.");
            } else if (!items.length) {
                return warn("Ajoutez au moins un produit à la liste.");
            }

            const n = create_notify(editing ? "Modification en cours" : "Création en cours", "Veuillez patienter...");

            try {
                if (editing) await Products.updateOwnerProduct({
                    productId:  data.productId,
                    categoryId: data.categoryId,
                    libelle:    data.libelle,
                    prixUnit:   data.prixUnit,
                    file:       data.file
                });
                else for (const p of items) await Products.createOwnerProduct({
                    categoryId: p.categoryId,
                    libelle:    p.libelle,
                    prixUnit:   p.prixUnit,
                    file:       p.file
                });

                await Inventories.build_inventory(true);
                await Event.buildEvent(true);
                await Inventories.build_inventory_datails(true);

                n.success("Terminée");
                close();
            } catch (err) {
                console.error(err);
                n.error("Échec", err.message || "L'opération a échoué.");
            }
        };

        const renderCategories = () => {
            const container = root().querySelector(".category-items");
            if (!container) return;
            container.innerHTML = "";

            categories.forEach(c => {
                const html = create_listTitle(
                    get_icon("category", 20),
                    create_simple_text(c.libelle, "var(--normal-size)", "var(--dark-color)", "start", "600"),
                    "",
                    "",
                    create_icon_button(get_icon("edit", 15), "var(--text-color)", "", () => editCategory(c.categoryId))
                );
                container.insertAdjacentHTML("beforeend", html);
            });
        };

        const renderCategoryBtn = () => {
            const holder = root().querySelector(".category-action");
            if (!holder) return;
            holder.innerHTML = create_simple_button(
                catEdit !== null ? "Modifier la catégorie" : "Enregistrer la catégorie",
                "#fff",
                "var(--primary-color)",
                "auto",
                saveCategory
            );
        };

        const resetCategory = () => {
            Object.keys(cat).forEach(k => delete cat[k]);
            catEdit = null;
            const input = root().querySelector("input[type='text']");
            if (input) input.value = "";
            renderCategoryBtn();
        };

        const editCategory = (id) => {
            const c = categories.find(x => x.categoryId == id);
            if (!c) return;

            catEdit = c.categoryId;
            cat.libelle = c.libelle;

            const input = root().querySelector("input[type='text']");
            if (input) input.value = c.libelle;
            renderCategoryBtn();
        };

        const saveCategory = async () => {
            if (!cat.libelle) return warn("Le nom de la catégorie est requis.");

            const n = create_notify(catEdit !== null ? "Modification en cours" : "Création en cours", "Veuillez patienter...");

            try {
                if (catEdit !== null) await Products.updateOwnerCategory({ categoryId: catEdit, libelle: cat.libelle });
                else await Products.createOwnerCategory({ libelle: cat.libelle });

                categories = await Products.getOwnerProductsCategories();
                options = categories.map(c => [c.categoryId, c.libelle]);

                resetCategory();
                renderCategories();
                n.success("Terminée");
            } catch (err) {
                console.error(err);
                n.error("Échec", err.message || "L'opération a échoué.");
            }
        };

        const switchToAddCategorie = () => {
            root().innerHTML = `
                <div class="popup-header">
                    ${create_listTitle(
                        get_icon("category"),
                        create_simple_text("Catégories", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text("Ajouter ou modifier une catégorie de produit", "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", switchToAddProduct)
                    )}
                </div>

                <div class="popup-body scrollable-content">
                    ${create_field("Nom de la catégorie", create_default_input("", setCat("libelle"), "text", "", ""))}
                    <div class="category-action dflex-start-1 w-100 jce aic"></div>
                    <div class="category-items"></div>
                </div>
            `;

            Object.keys(cat).forEach(k => delete cat[k]);
            catEdit = null;
            renderCategoryBtn();
            renderCategories();
        };

        const switchToAddProduct = () => {
            root().innerHTML = `
                <div class="popup-header">
                    ${create_listTitle(
                        get_icon(editing ? "edit" : "product"),
                        create_simple_text(editing ? "Modification de produit" : "Creation de produit", "1.1rem", "var(--dark-color)", "start", "600"),
                        create_simple_text(editing ? "Modifier ce produit" : "Ajouter un produit à vos stock", "var(--small-size)", "var(--text-color)", "start", ""),
                        "",
                        create_icon_button(get_icon("close"), "var(--dark-color)", "transparent", close)
                    )}
                </div>

                <div class="popup-body scrollable-content">
                    <div class="dflex-start-1 w-100 aie">
                        ${create_field("Sélectionner une catégorie",
                            create_select_input("Aucune catégorie sélectionnée", options, set("categoryId"), data.categoryId))}
                        ${create_icon_button(get_icon("add"), "var(--light-color)", "var(--primary-color)", switchToAddCategorie)}
                    </div>

                    <div class="dflex-start-1 w-100 aic">
                        <div class="dblock-start-1 gap-5">
                            ${create_field("Nom du produit", create_default_input("", set("libelle"), "text", "", data.libelle))}
                            ${create_field("Prix unitaire", create_default_input("", set("prixUnit"), "number", "", data.prixUnit))}
                        </div>
                        <div class="popup-photo" style="flex:1"></div>
                    </div>

                    ${editing ? "" : `
                        <div class="product-action dflex-start-1 w-100 jce aic"></div>
                        <div class="product-items"></div>
                    `}
                </div>

                <div class="popup-actions">
                    ${create_simple_button("Annuler", "var(--text-color)", "var(--surface-hover)", "auto", close)}
                    ${create_simple_button(editing ? "Modifier" : "Créer les produits", "#fff", "var(--primary-color)", "auto", submit)}
                </div>
            `;

            renderPhoto();
            renderActionBtn();
            renderItems();
        };

        ov = create_overlay(`<div class="add-product-popup popup"></div>`, true, "center");
        switchToAddProduct();
        return ov;
    }

    static async showDeleteProduct(product) {
        const ok = await create_alert(
            "Supprimer ce produit",
            `Le produit ${product.libelle} sera définitivement supprimé.`,
            "Annuler",
            "Supprimer"
        );
        if (!ok) return;

        const n = create_notify("Suppression en cours", "Veuillez patienter...");

        try {
            await Products.deleteOwnerProduct(product.productId);

            await Inventories.build_inventory(true);
            await Event.buildEvent(true);
            await Inventories.build_inventory_datails(true);

            n.success("Terminée");
        } catch (err) {
            console.error(err);
            n.error("Échec", err.message || "La suppression a échoué.");
        }
    }
}