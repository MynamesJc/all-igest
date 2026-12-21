import { IposUI } from "../views/scripts/ipos_ui.js";
import { User } from "../controls/users.js";
import { ImemberUI } from "../views/scripts/imember_ui.js";
import { Sites } from "../controls/sites.js";
import { SiteUI } from "../views/scripts/site_ui.js";
import { IpointUI } from "../views/scripts/ipoint_ui.js";
import { SitePopup } from "./site-popup.js";
import { AppDate } from "../controls/app-date.js";

const aside_options = [
    { icon: get_icon("pos"),    name: "I-Pos", hasoption : true,  render :  IposUI.build_iposContent, options : () => IposUI.build_iposOptions() },
    { icon: get_icon("point"),  name: "I-Point", hasoption : true,  render : IpointUI.build_ipointContent , options : () => IpointUI.build_ipointOptions() },
    { icon: get_icon("member"), name: "I-Member", hasoption : true, render : ImemberUI.build_imemberContent, options : () =>  ImemberUI.build_imemberOptions() },
];


let active_option = aside_options[0].name;

export async function build_app_aside() {
    const aside = document.getElementById("layout-aside");

    aside.innerHTML = `
        <div class="aside-top">
            ${aside_options.map(o => `
                <button class="aside-item ${o.name === active_option ? "active" : ""}" data-name="${o.name}">
                    ${o.icon}
                    <span>${o.name}</span>
                </button>
            `).join("")}
            <div class="options scrollable-content">
                ${ await Sites.createSiteList(
                    (site) => {
                        SiteUI.build_SiteContent();
                        close_layout("layout-right");
                    },
                    () => SitePopup.showAddSite()
                )}
            </div>
        </div>
        <div class="aside-bottom">
            ${User.createUserProfile()}
        </div>

    `;

    aside.querySelectorAll(".aside-item").forEach(btn => {
        btn.onclick = () => {
            active_option = btn.dataset.name;
            build_app_aside();
            render_content();
        };
    });

}



export function render_content(reload = false) {
    const option = aside_options.find(o => o.name === active_option);
    option.render(reload);
    if (!reload) {
        if (option.hasoption) {
            display_layout("layout-right");
            option.options();
        } else {
            close_layout("layout-right");
        }
    }
}

AppDate.onChange(() => render_content(true));

