import assert from "node:assert/strict";
import {settingsPanel,mapSources} from "../custom_components/wondershift_view/frontend/view-settings.js";

// Malý DOM double: ověřuje konfiguraci, viditelnost a odeslané hodnoty,
// nikoli skutečné vykreslování CSS.
class Element {
    constructor(tag){this.tag=tag;this.children=[];this.style={};this.value="";this.checked=false;this.type="";this.textContent="";this.attrs={};}
    append(...children){for(const c of children){if(typeof c==="object"){c.parent=this;}this.children.push(c);}}
    replaceChildren(...children){this.children=[];this.append(...children);}
    setAttribute(k,v){this.attrs[k]=v;}
}
globalThis.document={createElement:tag=>new Element(tag)};
const walk=node=>[node,...node.children.filter(x=>typeof x==="object").flatMap(walk)];
const label=(root,name)=>walk(root).find(e=>e.tag==="label"&&e.children.some(x=>x.textContent===name));
const input=group=>group.children.find(x=>x.tag==="input"||x.tag==="select");
const button=(root,name)=>walk(root).find(e=>e.tag==="button"&&e.textContent===name);
const original={name:"Google 3D",type:"google",url:"",layers:"",api_key:"demo-key",attribution:"",infourl:"",enabled:true,use_to_export:false};
let saved,updated;
const hass={callWS:async req=>{
    if(req.action==="get")return {maps:[original]};
    saved=req.data.maps;return {maps:saved};
}};
const parent=new Element("div");
settingsPanel(parent,hass,{},data=>{updated=data},(cs,en)=>cs);
const details=parent.children[0];details.open=true;await details.ontoggle();
const picker=input(label(parent,"Mapový zdroj"));picker.value="0";picker.onchange();
const type=input(label(parent,"Typ"));
assert.equal(type.value,"google");
assert.equal(input(label(parent,"API klíč")).value,"demo-key");
assert.equal(input(label(parent,"API klíč")).type,"password");
for(const text of ["URL ({api_key})","Vrstva WMS","Zdroj dat / atribuce","Podmínky / info","Export povolen licencí"])
    assert.equal(label(parent,text).style.display,"none",text);
assert.equal(label(parent,"API klíč").style.gridColumn,"1 / -1");
assert(walk(parent).some(e=>e.style.cssText?.includes("minmax(min(100%,220px),1fr)")));
type.value="wms";type.onchange();
assert.equal(label(parent,"Vrstva WMS").style.display,"grid");
assert.equal(label(parent,"URL ({api_key})").style.display,"grid");
type.value="xyz";type.onchange();
assert.equal(label(parent,"Vrstva WMS").style.display,"none");
assert.equal(label(parent,"Export povolen licencí").style.display,"inline-flex");
type.value="google";type.onchange();
input(label(parent,"Export povolen licencí")).checked=true;
await button(parent,"Uložit zdroj").onclick();
await new Promise(r=>setImmediate(r));
assert.equal(saved[0].api_key,"demo-key");
assert.equal(saved[0].use_to_export,false);
assert.equal(updated.maps[0].name,"Google 3D");
console.log("PASS map editor: responsive grid, grouped labels, Google/WMS/XYZ visibility, key preservation, export disabled.");

const maps=mapSources({}, {maps:[{name:"Own",type:"xyz",url:"https://api.mapy.com/{z}/{x}/{y}",use_to_export:true,maxNativeZoom:20},{name:"No",type:"xyz",url:"https://tile.example/{z}/{x}/{y}",use_to_export:false},{name:"Google",type:"google",use_to_export:true}]});
assert.deepEqual(maps.map(x=>x.use_to_export),[true,false,false]);assert.equal(maps[0].maxNativeZoom,20);
