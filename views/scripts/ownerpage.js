import { build_owner_header } from "../../components/ownerheader.js";
import { build_app_aside, render_content } from "../../components/appaside.js";

async function build_owner_page(){

    let header = build_owner_header();
    document.body.insertAdjacentHTML('beforeend', header);

    let container = build_layout();
    document.body.insertAdjacentHTML("beforeend", container);


    await build_app_aside();
    render_content();

}

await build_owner_page();