import { companyService } from "../services/php-services/company.js";
import { Toast } from "../widgets/toast.js";
import { Validator } from "./validators.js";

export class Company {
    constructor({
        entrepId  = null,
        ownerId   = "",
        logoUrl   = null,
        ifu       = null,
        name      = "",
        adresse   = null,
        tel       = null,
        email     = null,
        created_at = null,
        updated_at = null
    } = {}) {
        this.entrepId   = entrepId;
        this.ownerId    = ownerId;
        this.logoUrl    = logoUrl;
        this.ifu        = ifu;
        this.name       = name;
        this.adresse    = adresse;
        this.tel        = tel;
        this.email      = email;
        this.created_at = created_at;
        this.updated_at = updated_at;
    }


    toJSON() {
        return {
            ownerId: this.ownerId,
            logoUrl: this.logoUrl,
            ifu:     this.ifu,
            name:    this.name,
            adresse: this.adresse,
            tel:     this.tel,
            email:   this.email
        };
    }

    static async checkUpByEmail(email) {
        return companyService.checkUpCompanyByEmail(email);
    }


    async create(logoFile = null) {
        const res = await companyService.createCompany(this.toJSON(), logoFile);
        if (res.status === "success" && res.entrepId) {
            this.entrepId = res.entrepId;
            if (res.logoUrl) this.logoUrl = res.logoUrl;
        }
        return res;
    }

    async getCompanyByOwnerId(){
        const res = await companyService.getCompanyByOwnerId(this.ownerId);
        if (res.status === "success") res.company = new Company(res.company);
        return res;
    }



    static company_form_valid(company_data) {
        const filled = (v) => String(v ?? "").trim() !== "";

        if (!["name", "adresse", "ifu", "tel", "email"].every(k => filled(company_data[k])) || !company_data.logo) {
            Toast.failure("Veuillez remplir tous les champs.", { position: "top" });
            return false;
        }
        if (!Validator.ifu(company_data.ifu))     { Toast.failure("IFU invalide (13 chiffres).", { position: "top" }); return false; }
        if (!Validator.tel(company_data.tel))     { Toast.failure("Numéro de téléphone invalide.", { position: "top" }); return false; }
        if (!Validator.email(company_data.email)) { Toast.failure("Email invalide.", { position: "top" }); return false; }
        if (!Validator.file(company_data.logo))   { Toast.failure("Logo invalide (PNG, JPEG ou WebP, 2 Mo max).", { position: "top" }); return false; }

        return true;
    }
}