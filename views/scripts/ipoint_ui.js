import { Inventories } from "../../controls/inventories.js";
import { create_leftContent } from "../../components/leftcontent.js";
import { EntryPopup } from "../../components/entry-popup.js";
import { ProductPopup } from "../../components/product-popup.js";
import { EventPopup } from "../../components/event-popup.js";
import { Event } from "../../controls/events.js";
import { Activities } from "../../controls/activities.js";


export class IpointUI{


    // Some function
    static async  build_ipointContent(){
        let container = document.getElementById("layout-main");
        container.innerHTML = `
            ${create_leftContent(`${create_default_content(create_loader(""), "Chargement", "Récupération des données")}`)}
        `;

        const content = `
            <div class="inventories scrollable-content">
                
                ${await Inventories.build_inventoryHead()}
            
                <div class="inventories-body">
                  ${await Inventories.build_inventory()}
                  ${await Event.buildEvent()}
                  ${await Activities.buildIpointActivities()}
                  ${await Inventories.build_inventory_datails()}
                  
                </div>
                
            </div>

        `;

        container.innerHTML = content;
       
    }

    static build_ipointOptions() {
        document.getElementById("layout-right").innerHTML = `
            ${create_icon_button(get_icon("stock-in"),  "var(--text-light)", "", () => {EntryPopup.showAddEntry()})}
            ${create_icon_button(get_icon("inventory"), "var(--text-light)", "", () => {EventPopup.showAddEvent()})}
            ${create_icon_button(get_icon("add"),       "var(--text-light)", "", () => {ProductPopup.showAddProduct()})}
        `;
    }
}
