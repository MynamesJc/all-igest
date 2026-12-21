import { AppDate } from "../controls/app-date.js";
import { LocalStorage } from "../controls/localstorage.js";

export let selected_date = "" ;

export function build_owner_header() {
    const company = LocalStorage.getCompany();
    const user = LocalStorage.getUser();
    const connectedSite = /*LocalStorage.getconnectedSite()*/ "Aucn site" ;
    const companyInitial  = (company?.name || "").trim().split(/\s+/)[0].charAt(0) || "";

    const profile = user.picture != null
        ? `<img src="${user.picture}" alt="">` 
        : companyInitial;
    
    const leading = `
        <div class="dflex-center-1 gap-2" style = "color : var(--light-color) ;">
            <div class="dflex-center-1">
                <div class="logo logo-md">
                    <img src="${company?.logoUrl}" alt="">
                </div>
                <div class="dblock-start-1 gap-03">
                    <span class="title" style = "color : var(--light-color) ;">${company?.name}</span>
                    <span class="subtitle" id="site-selected-name" style = "color : var(--light-color) ;">${connectedSite?.name || "Aucun site"}</span>
                </div>
            </div>
            ${create_date_widget((value) => AppDate.set(value.slice(0, 10)))}
        </div>
        
    `;
    
    
    const actions = create_icon_button(get_icon("setting"), "var(--light-color)", "", () => { }, false);

    return create_app_bar(
        leading,
        "",
        actions,
        {
            position: "relative",
            background : "var(--primary-color)",
        }
    );
}

