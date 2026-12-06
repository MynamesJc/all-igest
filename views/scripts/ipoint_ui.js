

export class IpointUI{


    // Some function
    static build_ipointContent(){
        let container = document.getElementById("layout-main");
        container.innerHTML = `
            <h1>I-POINT</h1>
        
        `;
    }

    static build_ipointOptions(){
        let container = document.getElementById("layout-right");
        container.innerHTML = `
            <div>I-POINT OPTIONS</div>
        
        `;
    }
}
