import assert from "node:assert/strict";
class Element {
  constructor(tag){this.tag=tag;this.children=[];this.isConnected=true;this.clientWidth=500;this.attrs=new Map();}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  add(option){this.append(option);}
  removeAttribute(key){this.attrs.delete(key);}
  hasAttribute(key){return this.attrs.has(key);}
  addEventListener(){}
}
const registry=new Map([["map-card", class {}]]);
globalThis.HTMLElement=Element;
globalThis.customElements={get:key=>registry.get(key),define:(key,cls)=>registry.set(key,cls)};
globalThis.document={createElement:tag=>new Element(tag)};
globalThis.Option=class {constructor(label,value){Object.assign(this,{label,value});}};
globalThis.localStorage=globalThis.sessionStorage={getItem:()=>null,setItem(){}};
let config,mapCard;
globalThis.window={loadCardHelpers:async()=>({createCardElement:args=>{config=args;return mapCard={};}})};
await import("../custom_components/wondershift_view/frontend/wondershift-view-card.js");
const card=new (registry.get("wondershift-view-card"))();
card.config={mode:"detail"};
const states={};
card._hass={states,language:"cs"};
const host=new Element("div");
await card.renderMap(host,[
  {points:[[14,50],[14.1,50.1]],color:"#ff0000"},
  {points:[[14.2,50.2],[14.3,50.3]],color:"#0000ff"}
],[
  {properties:{kind:"start",Název:"Start"},geometry:{type:"Point",coordinates:[14,50]}}
],[[14,50]]);
assert.equal(config.entities.length,3);
for(const layer of config.entities.filter(x=>x.geojson)){
  assert.equal(layer.tap_action.action,"none");
  assert.equal(layer.geojson.hide_marker,true);
  assert.equal(mapCard.hass.states[layer.entity].attributes.map_geojson.type,"MultiLineString");
  assert.equal(states[layer.entity],undefined);
}
assert.equal(config.entities[2].tap_action.action,"none");
assert(config.plugins.some(x=>x.name==="WonderShift body trasy"));
console.log("PASS: internal GeoJSON layers have no HA more-info action, geometry and tooltip plugin retained.");
