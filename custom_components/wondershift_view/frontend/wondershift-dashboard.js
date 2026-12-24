import {profileData, deviceProfile} from "./vehicle-profiles.js?v=0.1.47";
/** WonderShift 0.1.42: generujeme konfiguraci nativních HA karet, ne další senzory.
 * Regenerace pouze při změně registrů. Běžné hodnoty obsluhuje přímo frontend HA.
 * Žádná pevná MAC, názvy entit ani závislost na jazyce při identifikaci MQTT zařízení.
 */
const words = {
  cs: {online:"Online",book:"Kniha jízd",analysis:"Analýza jízd",bridge:"Bridge",control:"Control",
    tele:"Telemetrie",system:"Diagnostika",state:"Ovládání",position:"Poslední známá poloha",
    saved:"Poslední uložené hodnoty",other:"Další údaje",devices:"Zařízení",empty:"Zatím nebylo nalezeno žádné zařízení tohoto typu.",
    last:"Poslední kontakt",back:"Zpět",live:"Živá telemetrie",map:"Poloha"},
  en: {online:"Online",book:"Ride log",analysis:"Ride analysis",bridge:"Bridge",control:"Control",
    tele:"Telemetry",system:"Diagnostics",state:"Controls",position:"Last known location",
    saved:"Last saved values",other:"Other data",devices:"Devices",empty:"No devices of this type discovered yet.",
    last:"Last contact",back:"Back",live:"Live telemetry",map:"Location"},
};
const lang = hass => (hass.language || hass.locale?.language || "").toLowerCase().startsWith("cs") ? words.cs : words.en;
const values = (x,key) => Array.isArray(x) ? x : Object.entries(x || {}).map(([id,e])=>({[key]:id,...e}));
const lower = x => String(x || "").toLowerCase();
const deviceName = d => d.name_by_user || d.name || d.model || d.id;
const idParts = d => (d.identifiers || []).filter(x => Array.isArray(x) && x[0] === "mqtt").map(x => lower(x[1]));
// Zachová veřejné mapové vrstvy ze vzorového dashboardu 0.1.40.
// Soukromé API klíče uživatele do instalace nepatří; map_card je volitelný.
const DEFAULT_MAP = {base_maps:[
  {name:"Satelitní – svět (EOX)",type:"wmts",url:"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",attribution:"EOxCloudless (https://cloudless.eox.at) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017) · CC BY 4.0",maxNativeZoom:14,use_to_export:false},
  {name:"ČÚZK – Ortofoto ČR",type:"xyz",url:"https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}",attribution:"© ČÚZK · https://geoportal.cuzk.gov.cz/",minNativeZoom:6,maxNativeZoom:20,use_to_export:false}
]};
const bridgeId = /^wondershift-([0-9a-f]{12}|[0-9a-f]{4})$/;
const controlId = /^ww([0-9a-f]{12}|[0-9a-f]{4})[0-9a-f]{8}-[0-9a-f]{3}$/;
const norm = x => lower(x).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"_");

function classify(device, entries) {
  const ids = idParts(device);
  for (const id of ids) {
    const m = bridgeId.exec(id) || /^bmw-wonderwheel-([0-9a-f]{4}|[0-9a-f]{12})$/.exec(id);
    if (m) return {kind:"bridge",suffix:m[1]};
    const c = controlId.exec(id);
    if (c) return {kind:"control",suffix:c[1]};
  }
  // Starší registr / zkrácená frontendová data: původní jméno (ne uživatelské přejmenování).
  const name = lower(device.name);
  const match = /(?:wondershift|wonderdhift)[\s_-]+(bridge|control|android)[\s·_-]*([0-9a-f]{12}|[0-9a-f]{4})?/.exec(name);
  if (match) return {kind:match[1]==="bridge"?"bridge":"control",suffix:match[2]||""};
  // Nouzový fallback jen pro entity s MQTT platformou a odpovídajícím názvem.
  for (const e of entries) {
    if (e.platform && e.platform !== "mqtt") continue;
    const m = /^(?:sensor|binary_sensor|device_tracker)\.(?:wondershift|wonderdhift)_(bridge|control|android)_([0-9a-f]{12}|[0-9a-f]{4})_/.exec(e.entity_id);
    if (m) return {kind:m[1]==="bridge"?"bridge":"control",suffix:m[2]};
  }
  return null;
}

function category(e, device) {
  if (e.entity_id.startsWith("device_tracker.")) return "position";
  const name = norm(e.original_name || e.name || e.entity_id);
  const uid = lower(e.unique_id);
  const id = norm(e.entity_id);
  // Samostatně označíme známé retained veličiny podle registru, ne jako vzorek živého CAN.
  const saved = /(?:^|_)(?:odometer|odometr|odo_km|fuel_pct|tire_front_bar|tire_rear_bar|voltage_can|voltage_adc|napeti_can|napeti_adc)(?:_|$)/;
  if (saved.test(uid+"_"+name+"_"+id) && !/_dbc_/.test(uid)) return "saved";
  // Dynamický CAN signál je telemetrie i bez jednotky či device_class.
  if (/_dbc_/.test(uid) || /_dbc_/.test(id) || /_moto(?:_|$)/.test(id) || /_moto(?:_|$)/.test(name) || /_moto_/.test(uid)) return "tele";
  if (/_state(?:_|$)/.test(uid) || /_state(?:_|$)/.test(id) || /(?:^|_)(hid|shift|caps|cancel|rezim_tft|mode|zdroj_dat|can_valid|can_platny)(?:_|$)/.test(name)) return "state";
  if (e.entity_category === "diagnostic" || /_esp(?:_|$)/.test(uid) || /_esp(?:_|$)/.test(id) ||
      /(?:^|_)(vin|vin_source|uptime|doba_provozu|doba_behu|posledni_kontakt|last_contact|last_sample|cas_posledniho_vzorku|firmware|cpu[01]|heap|wifi|mqtt|ble|chip_temp|web_port|can_rx|can_bus|recording|probiha_zaznam|zaznam_jizdy|last_ride)(?:_|$)/.test(name+"_"+id)) return "system";
  // Neznámé položky z Bridge / Control se nezahodí. Standardní senzory patří do telemetrie.
  return e.entity_id.startsWith("sensor.") || e.entity_id.startsWith("binary_sensor.") ? "tele" : "other";
}

export function collectDevices(hass, config={}) {
  const entries = values(hass.entities,"entity_id").filter(e=>e && e.entity_id && e.device_id && !e.disabled_by && !e.hidden_by);
  const groups = new Map();
  for (const e of entries) {
    if (!groups.has(e.device_id)) groups.set(e.device_id,[]);
    groups.get(e.device_id).push(e);
  }
  const devices = [];
  for (const d of values(hass.devices,"id")) {
    if (!d?.id || d.disabled_by) continue;
    const es = groups.get(d.id) || [];
    const identity = classify(d,es);
    if (!identity || !es.length) continue;
    // Volitelný filtr v YAML; výchozí všechny i po přidání nového HW.
    if (Array.isArray(config.device_ids) && config.device_ids.length &&
        !config.device_ids.includes(d.id) && !config.device_ids.includes(identity.suffix)) continue;
    const item = {...identity,id:d.id,name:deviceName(d),groups:{tele:[],system:[],state:[],position:[],other:[],saved:[]}};
    for (const e of es) item.groups[category(e,d)].push(e);
    for (const list of Object.values(item.groups)) list.sort((a,b)=>a.entity_id.localeCompare(b.entity_id));
    devices.push(item);
  }
  return devices.sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
const heading = title => ({type:"heading",heading:title,heading_style:"title"});
const entityIds = es => es.map(e=>e.entity_id);
const entities = (title,es) => es.length ? [{type:"entities",title,show_header_toggle:false,entities:entityIds(es)}] : [];
// Stará discovery metadata Control mohou zůstat v registru i po vypnutí
// signálu. Živé karty skryjí neplatné hodnoty bez mazání entit či historie.
const telemetry = (title,es) => es.length ? [{type:"entity-filter",entities:entityIds(es),
  conditions:[{condition:"state",state_not:["unknown","unavailable","None","none","null","NA","UNKNOWN",""]}],
  show_empty:false,card:{type:"entities",title,show_header_toggle:false}}] : [];
const empty = text => ({type:"markdown",content:text});
const section = cards => ({type:"grid",cards});
const slug = d => d.kind+"-"+d.id.replace(/[^a-zA-Z0-9_-]/g,"_");
const nav = (d,base) => ({type:"button",name:d.name,icon:d.kind==="bridge"?"mdi:chip":"mdi:cellphone",
  tap_action:{action:"navigate",navigation_path:base+"/"+slug(d)}});
const selectedMap = d => {
  // Retained poslední fix má přednost, nevybíráme současně živý a poslední tracker téže motorky.
  const list=d.groups.position;
  const last=list.find(e=>/_last_gps$/.test(e.unique_id||"") || /posledni_znama_poloha|last_known/.test(norm(e.entity_id+"_"+(e.original_name||e.name||""))));
  return last || list[0];
};
function mapCard(trackers) {
  return trackers.length ? [{type:"map",entities:trackers.map(e=>({entity:e.entity_id})),hours_to_show:2,theme_mode:"auto"}] : [];
}
function detailCards(d,w) {
  return [...mapCard(d.groups.position.length?[selectedMap(d)]:[]),...entities(w.system,d.groups.system),
    ...entities(w.state,d.groups.state),...telemetry(w.tele,d.groups.tele),
    ...entities(w.saved,d.groups.saved),...entities(w.position,d.groups.position),...entities(w.other,d.groups.other)];
}
function view(title,path,icon,sections,extra={}) {
  return {type:"sections",title,path,icon,max_columns:3,sections,cards:[],...extra};
}
function primary(d) {
  // Kompaktní přehled: hlavní hodnoty + identita. Úplný dynamický seznam je v podrobnostech.
  const important=/(?:^|_)(?:speed|rychlost|rpm|otacky|lean|gear|ride_mode|fuel|odo|odometer|odometr|vin|vin_source|uptime|doba_provozu|last_sample|last_contact|posledni_kontakt|cas_posledniho_vzorku|recording|probiha_zaznam)(?:_|$)/;
  return [...d.groups.system,...d.groups.tele].filter(e=>important.test(norm(e.original_name||e.name||e.entity_id)+"_"+norm(e.entity_id)));
}

export function generateDashboard(config,hass) {
  const w=lang(hass), ds=collectDevices(hass,config);
  const path=typeof location!=="undefined"?location.pathname.split("/").filter(Boolean)[0]:null;
  const base="/"+String(config.dashboard_path || (path && path!=="config"?path:"wondershift-view")).replace(/^\/+|\/+$/g,"");
  const controls=ds.filter(d=>d.kind==="control");
  const bridges=ds.filter(d=>d.kind==="bridge");
  const online=[];
  const trackers=controls.map(selectedMap).filter(Boolean);
  if(trackers.length) online.push(section([heading(w.position),...(config.shared_online_map?[{type:"custom:wondershift-view-card",mode:"online",tracker_ids:trackers.map(e=>e.entity_id),map_card:{...DEFAULT_MAP,...config.map_card,base_maps:[...(config.map_card?.base_maps||[]),...DEFAULT_MAP.base_maps]}}]:mapCard(trackers))]));
  // Control má pro spárovanou plnou identitu přednost v přehledu. Žádné párování pouze podle krátkého suffixu.
  for(const d of ds) {
    const chosen=primary(d);
    const paired=d.kind==="bridge" && d.suffix.length===12 ? controls.filter(c=>c.suffix===d.suffix) : [];
    // Živý recording binary_sensor má availability i expire_after. Pokud
    // všichni spárovaní Control ztratí kontakt, nativní conditional karta
    // ukáže přímou CAN telemetrii z Bridge (bez zásahu do dat).
    const heartbeats=paired.map(c=>c.groups.system.find(e=>e.entity_id.startsWith("binary_sensor.") &&
      /(?:recording|probiha_zaznam)/.test(norm((e.unique_id||"")+"_"+e.entity_id+"_"+(e.name||"")))));
    const system=entities(w.system,chosen.filter(e=>d.groups.system.includes(e)));
    let live=telemetry(w.live,chosen.filter(e=>!d.groups.system.includes(e)));
    if(live.length && heartbeats.length && heartbeats.every(Boolean)) {
      live=[{type:"conditional",conditions:heartbeats.map(e=>({condition:"state",entity:e.entity_id,state:["unavailable","unknown"]})),card:live[0]}];
    }
    // Neznámá dostupnost Control: raději explicitně zobrazit oba zdroje.
    online.push(section([heading(d.name),nav(d,base),...system,...live,...entities(w.saved,d.groups.saved)]));
  }
  if(!online.length) online.push(section([empty(w.empty)]));
  const groupView=(list,title,path,icon)=>view(title,path,icon,list.length?list.map(d=>section([heading(d.name),nav(d,base),...detailCards(d,w)])):[section([empty(w.empty)])]);
  const book={type:"custom:wondershift-view-card",mode:"book",grid_options:{columns:"full"},detail_path:base+"/analize",map_card:{...DEFAULT_MAP,...config.map_card,base_maps:[...(config.map_card?.base_maps||[]),...DEFAULT_MAP.base_maps]},vehicles:config.vehicles||{}};
  const analysis={type:"custom:wondershift-view-card",mode:"detail",grid_options:{columns:"full"},book_path:base+"/prehled-jizd",map_card:{...DEFAULT_MAP,...config.map_card,base_maps:[...(config.map_card?.base_maps||[]),...DEFAULT_MAP.base_maps]},vehicles:config.vehicles||{}};
  return {title:config.title||"WonderShift View",views:[
    view(w.online,"online","mdi:speedometer",online),
    view(w.book,"prehled-jizd","mdi:clipboard-list-outline",[section([book])],{max_columns:1}),
    view(w.analysis,"analize","mdi:chart-box-outline",[section([analysis])],{max_columns:1}),
    groupView(controls,w.control,"control","mdi:cellphone"),
    groupView(bridges,w.bridge,"bridge","mdi:chip"),
    ...ds.map(d=>view(d.name,slug(d),d.kind==="bridge"?"mdi:chip":"mdi:cellphone",
      [section([heading(d.name),...detailCards(d,w)])],{subview:true,back_path:base+"/"+d.kind,max_columns:2}))
  ]};
}
/** Volitelné lokální bloky do libovolného dashboardu. Výchozí automatický
 * dashboard se nemění. Filtry jsou pouze prezentace, nikdy nepotlačují MQTT.
 */
const GROUPS = {telemetry:"tele",diagnostics:"system",controls:"state",location:"position",
  saved:"saved",other:"other",all:"all",tele:"tele",system:"system",state:"state",position:"position"};
const ORDER = ["system","state","tele","saved","position","other"];
const unavailable = ["unknown","unavailable","None","none","null","NA","UNKNOWN",""];
const parsePatterns = value => (Array.isArray(value)?value:typeof value==="string"?value.split(","):[])
  .filter(x=>typeof x==="string"&&x.trim()).map(x=>x.trim());
function match(pattern,id) {
  // Podporujeme jen jednoduché globy * a ?. Ostatní znaky jsou doslovné.
  const escaped = Array.from(pattern,c=>c==="*" ? ".*" : c==="?" ? "." : c.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("");
  return new RegExp("^"+escaped+"$","i").test(id);
}
export function generateSection(config,hass) {
  const w=lang(hass), cards=[];
  const source=config.source||"all", groupKey=config.group||"telemetry";
  const group=Object.hasOwn(GROUPS,groupKey)?GROUPS[groupKey]:null;
  const display=config.display||"entities";
  if(!["all","bridge","control"].includes(source) || !group || !["entities","tiles","map"].includes(display))
    return section([empty(hass.language?.startsWith("cs")?"Neplatné nastavení sekce WonderShift.":"Invalid WonderShift section configuration.")]);
  const include=parsePatterns(config.include),exclude=parsePatterns(config.exclude);
  const selectedIds=Array.isArray(config.entity_ids)?config.entity_ids:[];
  const allow=e=>(!selectedIds.length||selectedIds.includes(e.entity_id))&&(!include.length || include.some(p=>match(p,e.entity_id))) && !exclude.some(p=>match(p,e.entity_id));
  const devices=collectDevices(hass,config).filter(d=>(source==="all"||d.kind===source)&&
    (!config.profile_id||deviceProfile(d,hass,profileData(hass))?.id===config.profile_id));
  if(config.title) cards.push(heading(String(config.title)));
  let found=0;
  for(const d of devices) {
    const rows=[];
    for(const g of display==="map"?["position"]:group==="all"?ORDER:[group]) {
      const es=d.groups[g].filter(allow);
      if(!es.length) continue;
      if(display==="map"){
        const chosen=selectedMap({...d,groups:{...d.groups,position:es}});
        if(chosen) rows.push(...mapCard([chosen]));
        continue;
      }
      // Výchozí filtr platí jen pro živou telemetrii. Diagnostiku, uložené
      // hodnoty a historii vidíme i při nedostupnosti (lze přepnout).
      const hide=config.show_unavailable===false || (config.show_unavailable!==true && g==="tele");
      if(display==="tiles") {
        if(group==="all") rows.push(heading(w[g]));
        for(const e of es) {
          const tile={type:"tile",entity:e.entity_id};
          rows.push(hide ? {type:"conditional",conditions:[{condition:"state",entity:e.entity_id,state_not:unavailable}],card:tile} : tile);
        }
      } else {
        const label=w[g];
        rows.push(...(hide?telemetry(label,es):entities(label,es)));
      }
    }
    if(!rows.length) continue;
    ++found;
    if(config.show_device_heading!==false) cards.push(heading(d.name));
    cards.push(...rows);
  }
  if(!found) cards.push(empty(w.empty));
  return section(cards);
}

async function registryHass(hass) {
  // Starší frontend: jednorázový fallback, pokud registry nejsou součástí hass.
  if(hass.devices && hass.entities) return hass;
  try {
    const [devices,entities]=await Promise.all([hass.callWS({type:"config/device_registry/list"}),hass.callWS({type:"config/entity_registry/list"})]);
    return {...hass,devices,entities};
  } catch {return hass;}
}

if(typeof customElements!=="undefined") {
  const register=(tag,cls)=>{if(!customElements.get(tag)) customElements.define(tag,cls);};
  class WonderShiftDashboardStrategy extends HTMLElement {
    static registryDependencies=["devices","entities"];
    static getCreateSuggestions(){return {title:"WonderShift View",icon:"mdi:motorbike"};}
    static async generate(config,hass){return generateDashboard(config,await registryHass(hass));}
  }
  class WonderShiftSectionStrategy extends HTMLElement {
    static registryDependencies=["devices","entities"];
    static getStubConfig(){return {type:"custom:wondershift-telemetry",source:"all",group:"telemetry",display:"entities"};}
    static getConfigElement(){return document.createElement("wondershift-block-editor");}
    static async generate(config,hass){return generateSection(config,await registryHass(hass));}
  }

  /** Editor používá nativní ha-form a jeho select/boolean/text selektory.
   * Nemění neznámé YAML klíče, nepřidává trvalé helpery ani entity.
   */
  class WonderShiftBlockEditor extends HTMLElement {
    setConfig(config) {this._config={...config};this.sync();}
    set hass(hass) {
      const refresh=!this._hass || this._hass.devices!==hass.devices || this._hass.entities!==hass.entities || this._hass.language!==hass.language;
      this._hass=hass;
      if(this.form) this.form.hass=hass;
      if(refresh) this.sync();
    }
    connectedCallback(){this.sync();}
    sync() {
      if(!this.isConnected || !this._config || !this._hass) return;
      if(!this.form) {
        this.form=document.createElement("ha-form");
        this.form.addEventListener("value-changed",e=>this.changed(e));
        this.append(this.form);
      }
      const cs=lang(this._hass)===words.cs;
      const w=lang(this._hass);
      const opts=(arr,multiple=false)=>({select:{options:arr.map(([value,label])=>({value,label})),multiple,mode:"dropdown"}});
      const selected=Array.isArray(this._config.device_ids)?this._config.device_ids:[];
      // Zobraz i dříve vybrané zařízení, které je momentálně mimo registr.
      const options=collectDevices(this._hass).map(d=>[d.id,d.name+" ("+d.kind+")"]);
      for(const id of selected) if(!options.some(x=>x[0]===id)) options.push([id,id]);
      this.form.hass=this._hass;
      const profiles=profileData(this._hass).profiles.map(p=>[p.id,p.name]);
      if(this._config.profile_id&&!profiles.some(p=>p[0]===this._config.profile_id))profiles.push([this._config.profile_id,this._config.profile_id]);
      const entityOptions=collectDevices(this._hass,this._config).flatMap(d=>Object.values(d.groups).flat().map(e=>[e.entity_id,(this._hass.states?.[e.entity_id]?.attributes?.friendly_name||e.original_name||e.name||e.entity_id)+" · "+d.name]));
      for(const id of this._config.entity_ids||[])if(!entityOptions.some(x=>x[0]===id))entityOptions.push([id,id]);
      this.form.schema=[
        {name:"source",selector:opts([["all",cs?"Všechny zdroje":"All sources"],["bridge","Bridge"],["control","Control"]])},
        {name:"device_ids",selector:opts(options,true)},
        {name:"profile_id",selector:opts([["",cs?"Všechny motocykly":"All motorcycles"],...profiles])},
        {name:"entity_ids",selector:opts(entityOptions,true)},
        {name:"group",selector:opts([["telemetry",w.tele],["diagnostics",w.system],["controls",w.state],["location",w.position],["saved",w.saved],["other",w.other],["all",cs?"Vše":"All"]])},
        {name:"display",selector:opts([["entities",cs?"Seznam entit":"Entities"],["tiles",cs?"Dlaždice":"Tiles"],["map",w.map]])},
        {name:"title",selector:{text:{}}},
        {name:"show_device_heading",selector:{boolean:{}}},
        {name:"availability",selector:opts([["auto",cs?"Automaticky":"Automatic"],["yes",cs?"Zobrazovat nedostupné":"Show unavailable"],["no",cs?"Skrýt nedostupné":"Hide unavailable"]])},
        {name:"include",selector:{text:{}}},
        {name:"exclude",selector:{text:{}}},
      ];
      const labels=cs?{profile_id:"Motocykl",entity_ids:"Vybrat parametry (prázdné = vše)",source:"Zdroj",device_ids:"Zařízení (prázdné = všechna)",group:"Skupina parametrů",display:"Zobrazení",title:"Vlastní nadpis",show_device_heading:"Nadpis zařízení",availability:"Nedostupné hodnoty",include:"Pouze entity (vzory, oddělené čárkou)",exclude:"Vynechat entity (vzory, oddělené čárkou)"}:
        {profile_id:"Motorcycle",entity_ids:"Select parameters (empty = all)",source:"Source",device_ids:"Devices (empty = all)",group:"Parameter group",display:"Display",title:"Custom title",show_device_heading:"Device heading",availability:"Unavailable values",include:"Include entities (comma-separated patterns)",exclude:"Exclude entities (comma-separated patterns)"};
      this.form.computeLabel=field=>labels[field.name]||field.name;
      this.form.data={profile_id:this._config.profile_id||"",entity_ids:this._config.entity_ids||[],source:this._config.source||"all",device_ids:selected,group:this._config.group||"telemetry",
        display:this._config.display||"entities",title:this._config.title||"",show_device_heading:this._config.show_device_heading!==false,
        availability:this._config.show_unavailable===true?"yes":this._config.show_unavailable===false?"no":"auto",
        include:parsePatterns(this._config.include).join(", "),exclude:parsePatterns(this._config.exclude).join(", ")};
    }
    changed(event) {
      if(!event.detail?.value || !this._config) return;
      event.stopPropagation();
      const value=event.detail.value, next={...this._config};
      for(const k of ["source","device_ids","profile_id","entity_ids","group","display","title","show_device_heading"]) {
        if(k in value) next[k]=value[k];
      }
      for(const k of ["include","exclude"]) if(k in value) next[k]=parsePatterns(value[k]);
      if(value.availability==="yes") next.show_unavailable=true;
      else if(value.availability==="no") next.show_unavailable=false;
      else if(value.availability==="auto") delete next.show_unavailable;
      this._config=next;
      this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:next},bubbles:true,composed:true}));
    }
  }

  /** Alternativa pro starší HA a masonry dashboard: nativní vertical-stack
   * uvnitř jedné vlastní karty. Při změnách hodnot jen předává hass.
   */
  class WonderShiftTelemetryCard extends HTMLElement {
    static getStubConfig(){return {type:"custom:wondershift-telemetry-card",source:"all",group:"telemetry",display:"entities"};}
    static getConfigElement(){return document.createElement("wondershift-block-editor");}
    setConfig(config) {this._config={...config};this.rebuild();}
    connectedCallback(){this.rebuild();}
    disconnectedCallback(){this._generation=(this._generation||0)+1;this._building=false;}
    set hass(hass) {
      const fingerprint=this._config?.profile_id?JSON.stringify(collectDevices(hass,this._config).map(d=>[d.id,deviceProfile(d,hass,profileData(hass))?.id])):"";
      const registryChanged=!this._hass || this._hass.devices!==hass.devices || this._hass.entities!==hass.entities || this._hass.language!==hass.language || this._profileFingerprint!==fingerprint;
      this._profileFingerprint=fingerprint;
      this._hass=hass;
      if(this._card) this._card.hass=hass;
      if(registryChanged || (!this._attempted&&!this._building)) this.rebuild();
    }
    getCardSize(){return this._card?.getCardSize?.()||3;}
    async rebuild() {
      if(!this.isConnected || !this._hass || !this._config) return;
      const token=this._generation=(this._generation||0)+1;
      this._building=true;this._attempted=true;
      try {
        const hass=await registryHass(this._hass), helpers=await window.loadCardHelpers();
        const cards=generateSection(this._config,hass).cards.map(c=>c.type==="heading"?
          {type:"markdown",content:"**"+String(c.heading).replace(/[*_~`<>]/g," ")+"**"}:c);
        const child=await helpers.createCardElement({type:"vertical-stack",cards});
        if(token!==this._generation || !this.isConnected) return;
        this._card=child;child.hass=this._hass;this.replaceChildren(child);
      } catch {
        if(token===this._generation && this.isConnected) {
          this._card=null;
          const error=document.createElement("ha-card");
          error.textContent=lang(this._hass)===words.cs?"Dynamický blok se nepodařilo načíst.":"Could not load the dynamic block.";
          this.replaceChildren(error);
        }
      } finally {if(token===this._generation) this._building=false;}
    }
  }

  register("ll-strategy-dashboard-wondershift-view",WonderShiftDashboardStrategy);
  register("ll-strategy-section-wondershift-telemetry",WonderShiftSectionStrategy);
  register("wondershift-block-editor",WonderShiftBlockEditor);
  register("wondershift-telemetry-card",WonderShiftTelemetryCard);
  window.customStrategies=window.customStrategies||[];
  if(!window.customStrategies.some(x=>x.type==="wondershift-view"&&x.strategyType==="dashboard"))
    window.customStrategies.push({type:"wondershift-view",strategyType:"dashboard",name:"WonderShift View",
      description:"Dynamic Bridge and Control telemetry, ride log and analysis",
      documentationURL:"https://github.com/majnerp1/wondershift-view"});
  if(!window.customStrategies.some(x=>x.type==="wondershift-telemetry"&&x.strategyType==="section"))
    window.customStrategies.push({type:"wondershift-telemetry",strategyType:"section",name:"WonderShift Telemetry",
      description:"Dynamic native Bridge and Control section"});
  window.customCards=window.customCards||[];
  if(!window.customCards.some(x=>x.type==="wondershift-telemetry-card"))
    window.customCards.push({type:"wondershift-telemetry-card",name:"WonderShift Telemetry",
      description:"Dynamic Bridge and Control block",preview:true});
}
