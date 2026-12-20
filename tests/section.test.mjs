import assert from "node:assert/strict";
import {generateSection} from "../custom_components/wondershift_view/frontend/wondershift-dashboard.js";
const a="112233445566",b="aabbccddeeff";
const ha={language:"cs",devices:{
  b1:{name:"WonderShift Bridge "+a},b2:{name:"WonderShift Bridge "+b},
  c1:{name:"WonderShift Control · "+a},other:{name:"Lamp"}
},entities:{}};
function add(device,name,extra={}) {
  ha.entities[name]={device_id:device,entity_id:name,platform:"mqtt",...extra};return name;
}
const rpm=add("b1","sensor.wondershift_bridge_"+a+"_rpm");
const heat=add("b1","sensor.wondershift_bridge_"+a+"_coolant");
const extra=add("b2","sensor.wondershift_bridge_"+b+"_special",{unique_id:"wondershift-"+b+"_dbc_X"});
const control=add("c1","sensor.wondershift_control_"+a+"_rpm");
const diag=add("b1","sensor.wondershift_bridge_"+a+"_uptime");
const tracker=add("c1","device_tracker.wondershift_control_"+a+"_posledni_znama_poloha_motorky");
add("other","sensor.unrelated");
const hidden=add("b1","sensor.wondershift_bridge_"+a+"_hidden",{hidden_by:"user"});
const disabled=add("b1","sensor.wondershift_bridge_"+a+"_disabled",{disabled_by:"user"});
const result=(cfg={})=>generateSection(cfg,ha);
const json=cfg=>JSON.stringify(result(cfg));
assert.equal(result({source:"bridge"}).type,"grid");
assert(json({source:"bridge"}).includes(rpm));
assert(json({source:"bridge"}).includes(extra));
assert(!json({source:"bridge"}).includes(control));
assert(!json({source:"bridge"}).includes(diag));
assert(!json().includes(hidden)&&!json().includes(disabled)&&!json().includes("unrelated"));
assert(json({source:"control"}).includes(control));
assert(json({device_ids:["b1"]}).includes(rpm)&&!json({device_ids:["b1"]}).includes(extra));
assert(json({device_ids:[b]}).includes(extra)&&!json({device_ids:[b]}).includes(rpm));
assert(json({group:"diagnostics"}).includes(diag)&&!json({group:"diagnostics"}).includes(rpm));
assert(json({group:"all"}).includes(rpm)&&json({group:"all"}).includes(diag));
assert(json({source:"bridge",include:["*_rpm"]}).includes(rpm)&&!json({source:"bridge",include:["*_rpm"]}).includes(heat));
assert(!json({exclude:"*_rpm, *_coolant"}).includes(rpm)&&json({exclude:"*_rpm, *_coolant"}).includes(extra));
assert(!json({include:"sensorX*"}).includes(rpm)); // literal dot is not wildcard
assert(json({include:"sensor.wondershift_bridge_"+a+"_rp?"}).includes(rpm));
assert.equal(result({source:"bridge",show_unavailable:true}).cards.find(c=>c.type==="entities").type,"entities");
assert(result({source:"bridge",display:"tiles"}).cards.some(c=>c.type==="conditional"&&c.card.type==="tile"));
assert(result({source:"bridge",display:"tiles",show_unavailable:true}).cards.some(c=>c.type==="tile"));
assert(result({source:"control",display:"map"}).cards.some(c=>c.type==="map"&&c.entities[0].entity===tracker));
assert(!result({show_device_heading:false}).cards.some(c=>c.type==="heading"));
assert.equal(result({title:"Moje sekce"}).cards[0].heading,"Moje sekce");
assert.equal(result({group:"toString"}).cards[0].type,"markdown");
delete ha.entities[extra];
assert(!json().includes(extra));
assert(!json({source:"bridge",include:"*nevermatches"}).includes(rpm));

// Registrace, editor a fallback karta: simulujeme pouze DOM a nativní helper HA.
const elements=new Map(), events=[];
class Element {
  isConnected=true;
  children=[];
  append(e){this.children.push(e);}
  replaceChildren(...e){this.children=e;}
  addEventListener(){}
  dispatchEvent(e){events.push(e);return true;}
}
globalThis.HTMLElement=Element;
globalThis.customElements={get:x=>elements.get(x),define:(x,cls)=>elements.set(x,cls)};
globalThis.document={createElement:x=>elements.has(x)?new (elements.get(x))():new Element()};
globalThis.window={};
let builds=0;
window.loadCardHelpers=async()=>({createCardElement:async cfg=>{builds++;return {cfg,hass:null,getCardSize:()=>3};}});
await import("../custom_components/wondershift_view/frontend/wondershift-dashboard.js?test-dom");
assert(elements.has("ll-strategy-dashboard-wondershift-view"));
assert(elements.has("ll-strategy-section-wondershift-telemetry"));
assert(window.customStrategies.some(x=>x.strategyType==="section"));
assert(window.customCards.some(x=>x.type==="wondershift-telemetry-card"));
const Strategy=elements.get("ll-strategy-section-wondershift-telemetry");
assert((await Strategy.generate(Strategy.getStubConfig(),ha)).cards.length);
const editor=Strategy.getConfigElement();
editor.setConfig({type:"custom:wondershift-telemetry",future_option:123});
editor.hass=ha;
assert(editor.form.schema.some(x=>x.name==="device_ids"));
editor.changed({detail:{value:{source:"bridge",device_ids:["b1"],group:"diagnostics",include:"*_uptime, *_cpu1",availability:"no"}},stopPropagation(){}});
assert.equal(events.at(-1).detail.config.future_option,123);
assert.deepEqual(events.at(-1).detail.config.include,["*_uptime","*_cpu1"]);
assert.equal(events.at(-1).detail.config.show_unavailable,false);
const card=new (elements.get("wondershift-telemetry-card"))();
card.setConfig({type:"custom:wondershift-telemetry-card",source:"bridge"});
card.hass=ha;
await new Promise(r=>setTimeout(r,0));
assert(card._card.cfg.type==="vertical-stack" && builds===1);
card.hass={...ha,states:{[rpm]:{state:"42"}}};
assert(builds===1); // hodnoty samotné karty neregenerují
assert.equal(card._card.hass.states[rpm].state,"42");
const next={...ha,entities:{...ha.entities}};
delete next.entities[rpm];card.hass=next;
await new Promise(r=>setTimeout(r,0));
assert(builds===2&&!JSON.stringify(card._card.cfg).includes(rpm));
console.log("PASS sections/card: zdroj, skupina, výběr HW, vzory include/exclude, dlaždice/mapa, dostupnost, registrace, editor, aktualizace registru bez rekonstrukce při změně hodnot.");
