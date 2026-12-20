import assert from "node:assert/strict";
import { collectDevices, generateDashboard } from "../custom_components/wondershift_view/frontend/wondershift-dashboard.js";
const a="112233445566",b="aabbccddeeff";
const ha={language:"cs",devices:{},entities:{}};
function device(id,name,identifiers,name_by_user) {
  ha.devices[id]={id,name,identifiers:identifiers.map(x=>["mqtt",x]),name_by_user};
}
function entity(device_id,suffix,extra={}) {
  const entity_id="sensor."+suffix;
  ha.entities[entity_id]={entity_id,device_id,platform:"mqtt",...extra};
  return entity_id;
}
device("br1","WonderShift Bridge "+a,["wondershift-"+a],"Garáž");
device("ct1","WonderShift Control · "+a,["ww"+a+"abcdef01-234"],"Telefon");
device("other","Not a WonderShift device",["other"]);
const rpm=entity("br1","wondershift_bridge_"+a+"_otacky_motoru");
const contact=entity("br1","wondershift_bridge_"+a+"_posledni_kontakt",{platform:"wondershift_view",entity_category:"diagnostic"});
const dyn=entity("br1","wondershift_bridge_"+a+"_side_stand",{unique_id:"wondershift-"+a+"_dbc_SideStandDown"});
const crpm=entity("ct1","wondershift_control_"+a+"_otacky_motoru_moto");
entity("ct1","wondershift_control_"+a+"_vin_esp");
const heartbeat="binary_sensor.wondershift_control_"+a+"_probiha_zaznam";
ha.entities[heartbeat]={entity_id:heartbeat,device_id:"ct1",unique_id:"ww"+a+"abcdef01-234_recording",platform:"mqtt"};
const hidden=entity("br1","wondershift_bridge_"+a+"_hidden",{hidden_by:"user"});
const disabled=entity("br1","wondershift_bridge_"+a+"_disabled",{disabled_by:"user"});
entity("other","unrelated");
const p="device_tracker.wondershift_control_"+a+"_posledni_znama_poloha_motorky";
ha.entities[p]={entity_id:p,device_id:"ct1",unique_id:"ww"+a+"abcdef01-234_last_gps",platform:"mqtt"};
let devices=collectDevices(ha);
assert.equal(devices.length,2);
assert.equal(devices[0].name,"Garáž");
assert(devices[0].groups.tele.some(x=>x.entity_id===dyn));
assert(devices[0].groups.system.some(x=>x.entity_id===contact));
let out=generateDashboard({},ha);
assert.deepEqual(out.views.slice(0,5).map(x=>x.path),["online","prehled-jizd","analize","control","bridge"]);
assert.equal(out.views[1].sections[0].cards[0].mode,"book");
assert.equal(out.views[2].sections[0].cards[0].mode,"detail");
let payload=JSON.stringify(out);
assert(!payload.includes(hidden) && !payload.includes(disabled) && !payload.includes("unrelated"));
assert(payload.includes(dyn) && payload.includes(contact));
assert(JSON.stringify(out.views[0]).includes(crpm));
const conditional=out.views[0].sections.flatMap(x=>x.cards).find(x=>x.type==="conditional");
assert(conditional.conditions.some(x=>x.entity===heartbeat));
assert(JSON.stringify(conditional.card).includes(rpm)); // Bridge záloha pouze bez živého Control
assert(JSON.stringify(out.views[4]).includes(rpm)); // Bridge má kompletní vlastní pohled
assert(JSON.stringify(out.views[0]).includes(p));
assert(payload.includes("entity-filter") && payload.includes("unavailable"));
// Přidání a odebrání za běhu HASS znamená nový výpočet registru.
device("br2","WonderShift Bridge "+b,["wondershift-"+b]);
const newField=entity("br2","wondershift_bridge_"+b+"_unknown_candidate",{unique_id:"wondershift-"+b+"_dbc_NewCandidate"});
out=generateDashboard({},ha);
assert(JSON.stringify(out).includes(newField));
delete ha.entities[dyn];
assert(!JSON.stringify(generateDashboard({},ha)).includes(dyn));
// Přejmenování entity nezpůsobí ztrátu identity, pokud je přiřazená ke správnému device.
delete ha.entities[crpm];
entity("ct1","renamed_sensor",{unique_id:"ww"+a+"abcdef01-234_rpm"});
assert(JSON.stringify(generateDashboard({},ha)).includes("sensor.renamed_sensor"));
// Kompaktní frontendový registr bez interních identifikátorů: jméno zařízení i fallback.
ha.devices.br2={name:"WonderShift Bridge "+b};
ha.entities[newField]={device_id:"br2"};
assert(collectDevices(ha).some(x=>x.id==="br2"));
assert.equal(collectDevices(ha,{device_ids:["br2"]}).length,1);
assert.equal(generateDashboard({}, {...ha,language:"en"}).views[1].title,"Ride log");
assert.equal(generateDashboard({}, {devices:{},entities:{}}).views.length,5);
const v=generateDashboard({vehicles:{ABC1234:"Test"},map_card:{card_size:8},dashboard_path:"custom-view"},ha);
assert.equal(v.views[1].sections[0].cards[0].detail_path,"/custom-view/analize");
assert.equal(v.views[1].sections[0].cards[0].vehicles.ABC1234,"Test");
assert.equal(v.views[2].sections[0].cards[0].map_card.card_size,8);
console.log("PASS dashboard: registr, plná MAC, source grouping, přidání/odebrání, přejmenování, hidden/disabled, mapa, jazyk, prázdný registr.");
