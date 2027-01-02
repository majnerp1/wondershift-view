import {googleSession,googleViewport} from "./google-tiles.js?v=0.2.12";
// Localize known API errors only; the server protocol and unknown diagnostic text remain intact.
function linkError(error,t){
  const messages={"Unknown primary":"Hlavní záznam nebyl nalezen.","Missing primary time":"Hlavní záznam nemá časové údaje.","Invalid or duplicate link":"Neplatné nebo duplicitní propojení.","No time overlap":"Záznamy se časově nepřekrývají.","Unknown position source":"Neznámý zdroj polohy.","Unknown parameter source":"Neznámý zdroj parametru."};
  const raw=error?.message||String(error);
  return t(messages[raw]||raw,raw);
}
/** Stejné WebSocket rozhraní: mapy v HA, vazby na NAS; klíče nepatří do dashboardu ani senzoru. */
export const settingsRequest=(hass,action="get",data)=>hass.callWS({type:"wondershift_view/settings",action,...(data?{data}:{})});
export function sourceURL(s){return String(s.url||"").replaceAll("{api_key}",encodeURIComponent(s.api_key||"")).replaceAll("{key}",encodeURIComponent(s.api_key||"")).replaceAll("{TileMatrix}","{z}").replaceAll("{TileCol}","{x}").replaceAll("{TileRow}","{y}");}
export function mapSources(config,settings){
  const c=config||{}, seen=new Set(),rows=[];
  for(const s of [...(c.base_maps||[]),c.custom_basemap,...(settings?.maps||[])]){
    if(!s?.name||s.enabled===false||seen.has(s.name.toLowerCase()))continue;
    seen.add(s.name.toLowerCase());
    const url=sourceURL(s);
    // Běžné zdroje respektují explicitní potvrzení licence, Google 3D nikoli.
    let allowed=false;
    try{allowed=!["google","google2d"].includes(s.type)&&["http:","https:"].includes(new URL(url).protocol);}catch{}
    rows.push({...s,url,use_to_export:allowed&&s.use_to_export===true});
  }
  return rows;
}
const el=(p,t,text)=>{const n=document.createElement(t);if(text!=null)n.textContent=text;p.append(n);return n;};
export function settingsPanel(parent,hass,config,updated,t){
  const box=el(parent,"details");el(box,"summary",t("Mapové zdroje","Map sources"));
  const body=el(box,"div");let loaded=false;
  box.ontoggle=async()=>{
    if(!box.open||loaded)return;loaded=true;
    const status=el(body,"div");
    try{
      let state=await settingsRequest(hass);const rows=structuredClone(state.maps||[]);
      const form=el(body,"div");
      // Každý label a jeho vstup jsou jeden nerozdělitelný blok.
      // Mřížka se na úzkém displeji sama změní na jediný sloupec.
      form.style.cssText="display:grid;gap:12px;max-width:760px;margin-top:8px;min-width:0";
      status.setAttribute("role","status");status.style.cssText="overflow-wrap:anywhere";
      const show=()=>{
        form.replaceChildren();
        const picker=el(form,"label");picker.style.cssText="display:grid;gap:4px;min-width:0";
        el(picker,"span",t("Mapový zdroj","Map source"));
        const sel=el(picker,"select");sel.style.cssText="width:100%;min-width:0;box-sizing:border-box";
        el(sel,"option",t("Nový zdroj","New source")).value="-1";
        rows.forEach((s,i)=>el(sel,"option",s.name).value=String(i));
        const editor=el(form,"div");
        editor.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px;min-width:0";
        const edit=()=>{
          editor.replaceChildren();let index=Number(sel.value);const row=rows[index]||{type:"xyz",enabled:true};
          const fields={},groups={};
          for(const [key,label] of [["name",t("Název","Name")],["type",t("Typ","Type")],["google_mode",t("Typ mapy Google","Google map type")],["url","URL ({api_key})"],["layers",t("Vrstva WMS","WMS layer")],["api_key",t("API klíč","API key")],["attribution",t("Zdroj dat / atribuce","Attribution")],["infourl",t("Podmínky / info","Terms / info")],["maxNativeZoom",t("Max. nativní zoom","Max native zoom")]]){
            const wrap=el(editor,"label");groups[key]=wrap;
            wrap.style.cssText="display:grid;gap:4px;min-width:0;align-content:start";
            if(["url","api_key","attribution","infourl","layers"].includes(key))wrap.style.gridColumn="1 / -1";
            el(wrap,"span",label);
            const input=el(wrap,["type","google_mode"].includes(key)?"select":"input");
            input.style.cssText="width:100%;min-width:0;box-sizing:border-box";
            if(key==="type")for(const type of ["xyz","wmts","wms","google","google2d"])el(input,"option",type==="google"?"Google 3D":type==="google2d"?"Google 2D":type.toUpperCase()).value=type;
            if(key==="google_mode")for(const [v,cs,en] of [["roadmap","Silniční","Roadmap"],["terrain","Terénní","Terrain"],["satellite","Satelitní (dle účtu)","Satellite (account dependent)"]])el(input,"option",t(cs,en)).value=v;
            if(key==="api_key"){input.type="password";input.autocomplete="off";input.spellcheck=false;}
            input.value=String(row[key]??(key==="type"?"xyz":key==="google_mode"?"roadmap":""));fields[key]=input;
            if(key==="maxNativeZoom"){input.type="number";input.min=1;input.max=30;input.step=1;}
            const hints={url:t("XYZ např. https://example.org/tiles/{z}/{x}/{y}.png · z = zoom, x/y = dlaždice; {api_key} = vlastní klíč.","XYZ e.g. https://example.org/tiles/{z}/{x}/{y}.png · z = zoom, x/y = tile; {api_key} = your key."),
              layers:t("Název vrstvy z dokumentace WMS.","Layer name from WMS documentation."),
              api_key:t("Pouze vlastní klíč; bez klíče ponech prázdné.","Your own key only; leave blank if not required."),
              attribution:t("Copyright, logo a odkaz dle poskytovatele.","Copyright, logo and link as required by provider."),
              maxNativeZoom:t("Nejvyšší dostupná úroveň dlaždic; prázdné = výchozí. WMS tisk používá výřez.","Highest available tile level; blank = default. WMS print uses a bounding box.")};
            if(hints[key])el(wrap,"small",hints[key]).style.cssText="opacity:.8;overflow-wrap:anywhere";
          }
          const checks=el(editor,"div");checks.style.cssText="grid-column:1 / -1;display:flex;flex-wrap:wrap;gap:12px 20px;align-items:center";
          for(const [key,label] of [["enabled",t("Aktivní","Enabled")],["use_to_export",t("Export povolen licencí","Export allowed by licence")]]){
            const wrap=el(checks,"label");groups[key]=wrap;wrap.style.cssText="display:inline-flex;gap:6px;align-items:center";
            const input=el(wrap,"input");input.type="checkbox";input.checked=row[key]??(key==="enabled");el(wrap,"span",label);fields[key]=input;
          }
          const hint=el(editor,"small");hint.style.cssText="grid-column:1 / -1;line-height:1.45;overflow-wrap:anywhere";
          const actions=el(editor,"div");actions.style.cssText="grid-column:1 / -1;display:flex;flex-wrap:wrap;gap:8px;align-items:center";
          const updateType=()=>{
            const google=fields.type.value==="google",google2d=fields.type.value==="google2d",wms=fields.type.value==="wms";
            // Oba typy Google mají pevné URL a zákaz obrazového exportu; 2D vybírá mapové téma.
            groups.google_mode.style.display=google2d?"grid":"none";
            for(const k of ["url","attribution","infourl","maxNativeZoom"])groups[k].style.display=google||google2d?"none":"grid";
            groups.layers.style.display=wms?"grid":"none";
            groups.use_to_export.style.display=google||google2d?"none":"inline-flex";
            hint.textContent=google?t("Google se používá pouze v 3D Replay; export je vypnutý. Klíč je mimo YAML, ne však šifrovaný.","Google is used only in 3D Replay; export is disabled. The key is outside YAML, but not encrypted."):
              google2d?t("Povol Map Tiles API. Lze použít stejný klíč jako pro Google 3D; klíč není šifrovaný. Satelitní podklad závisí na účtu, export je zakázán.","Enable Map Tiles API. The Google 3D key may be reused; it is not encrypted. Satellite depends on the account; export is disabled."):
              t("Klíč není šifrovaný. Export zaškrtni pouze pokud jej tvoje licence dovoluje.","Key is not encrypted. Enable export only if your licence permits it.");
          };
          fields.type.onchange=updateType;updateType();
          const read=()=>{
            const data=Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.type==="checkbox"?v.checked:v.value.trim()]));
            if(["google","google2d"].includes(data.type)){data.use_to_export=false;delete data.maxNativeZoom;}
            if(data.type!=="google2d")delete data.google_mode;
            return data;
          };
          const save=async(remove=false)=>{
            const next=structuredClone(rows);if(remove)next.splice(index,1);else if(index<0)next.push(read());else next[index]=read();
            try{state=await settingsRequest(hass,"maps",{maps:next});rows.splice(0,rows.length,...state.maps);status.textContent=t("Uloženo","Saved");updated(state);show();}catch(e){status.textContent=e.message;}
          };
          el(actions,"button",t("Uložit zdroj","Save source")).onclick=()=>save();
          if(index>=0)el(actions,"button",t("Odstranit","Remove")).onclick=()=>save(true);
          el(actions,"button",t("Test podkladu","Test source")).onclick=async()=>{
            const s=read(),url=sourceURL(s);
            // Explicitní test jen vytvoří session a ověří metadata výřezu, nestahuje obrázky.
            if(s.type==="google2d"){try{const session=await googleSession(s,hass.language||"cs");await googleViewport(session,{north:51,south:49,east:16,west:13},7);status.textContent=t("Google 2D: token a atribuce OK.","Google 2D: session and attribution OK.");}catch{status.textContent=t("Google 2D nedostupné. Ověř klíč, Map Tiles API, omezení účtu a domény.","Google 2D unavailable. Check key, Map Tiles API, account and origin restrictions.");}return;}
            if(s.type==="google"){status.textContent=t("Google vyzkoušej v 3D Replay.","Test Google in 3D Replay.");return;}
            let probe=url.replaceAll("{z}","7").replaceAll("{x}","68").replaceAll("{y}","43");
            if(s.type==="wms"){try{const u=new URL(url);for(const [k,v] of Object.entries({SERVICE:"WMS",REQUEST:"GetMap",VERSION:"1.1.1",LAYERS:s.layers,STYLES:"",SRS:"EPSG:3857",BBOX:"1252344,6261721,1565430,6574807",WIDTH:"256",HEIGHT:"256",FORMAT:"image/png"}))u.searchParams.set(k,v);probe=u.href;}catch{status.textContent="Invalid URL";return;}}
            const img=new Image();img.crossOrigin="anonymous";img.onload=()=>status.textContent=t("Dlaždice načtena (CORS OK).","Tile loaded (CORS OK).");img.onerror=()=>status.textContent=t("Dlaždice nedostupná nebo CORS.","Tile unavailable or CORS.");img.src=probe;
          };
        };
        // Katalog ani ukázky nic automaticky nepřidávají; podmínky služby ověřuje uživatel.
        const examples=el(form,"details");el(examples,"summary",t("Příklady mapových zdrojů","Map source examples"));
        const link=(name,url)=>{const a=el(examples,"a",name);a.href=url;a.target="_blank";a.rel="noopener noreferrer";a.style.display="block";};
        for(const [name,url,credit,zoom,terms] of [
          ["OpenStreetMap","https://tile.openstreetmap.org/{z}/{x}/{y}.png","© OpenStreetMap contributors · https://www.openstreetmap.org/copyright",19,"https://operations.osmfoundation.org/policies/tiles/"],
          ["ČÚZK · Ortofoto","https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}","© ČÚZK · https://geoportal.cuzk.gov.cz/",20,"https://ags.cuzk.gov.cz/opendata/"]]){
          const block=el(examples,"div",name+" · XYZ · "+t("bez API klíče","no API key")+" · maxNativeZoom "+zoom);
          block.style.cssText="margin-top:8px;overflow-wrap:anywhere;font-size:.85em";
          el(block,"div",url);el(block,"div",credit);link(t("Podmínky / info","Terms / info"),terms);
        }
        el(examples,"small",t("Veřejný přístup není automaticky povolení exportu.","Public access is not automatic permission to export."));
        link("Leaflet Providers","https://leaflet-extras.github.io/leaflet-providers/preview/");
        link("QuickMapServices","https://qms.nextgis.com/");
        sel.onchange=edit;edit();
      };show();
    }catch(e){status.textContent=e.message;loaded=false;}
  };
}
export function linksPanel(parent,hass,ride,rides,refresh,t,linkedSources=[]){
  // Počet skutečně aktivních doplňků; bez času nebo oprávnění stále zobrazíme přehled.
  const canEdit=Boolean(hass.user?.is_admin&&ride.start_at&&ride.duration_s);
  if(!canEdit&&!linkedSources.length)return;
  const box=el(parent,"details");
  el(box,"summary",t("Propojené záznamy","Linked records")+" ("+linkedSources.length+")");
  box.style.minWidth="0";box.style.overflowWrap="anywhere";
  if(linkedSources.length){
    el(box,"div",t("Doplněno z:","Linked from:"));
    for(const source of linkedSources)el(box,"div",source);
  }
  if(!canEdit)return;
  // Chyba načtení editoru nesmí odstranit již známý přehled.
  const content=el(box,"div");let loaded=false;
  box.ontoggle=async()=>{
    if(!box.open||loaded)return;loaded=true;
    try{
      const data=await settingsRequest(hass),inherited=rides.find(r=>r.id===ride.id)?.inherited_links;
      if(inherited&&!data.links?.[ride.id]){
        el(content,"div",t("Propojení převzato z původní jízdy; používá pouze časový rozsah tohoto úseku.","Links inherited from the original ride, limited to this segment's time range."));
        for(const row of inherited.sources)el(content,"div",row.id+" · "+row.offset+" s");
        return;
      }
      const spec=data.links?.[ride.id]||{sources:[],position:"auto"};
      const start=Date.parse(ride.start_at),end=start+ride.duration_s*1000;
      const candidates=rides.filter(r=>r.id!==ride.id&&r.start_at&&r.duration_s&&((Date.parse(r.start_at)<end&&Date.parse(r.start_at)+r.duration_s*1000>start)||spec.sources.some(s=>s.id===r.id)));
      const rows=[];
      for(const r of candidates){
        const wrap=el(content,"div"),check=el(wrap,"input");check.type="checkbox";const old=spec.sources.find(s=>s.id===r.id);check.checked=!!old;
        el(wrap,"span"," "+r.id+" · "+new Date(r.start_at).toLocaleString());
        const offset=el(wrap,"input");offset.type="number";offset.min="-86400";offset.max="86400";offset.step="0.1";offset.value=old?.offset||0;offset.title=t("Časový posun (s)","Time shift (s)");offset.style.width="6em";rows.push({id:r.id,check,offset});
      }
      const label=el(content,"label",t("Zdroj polohy","Position source")+" ");const pos=el(label,"select");pos.style.maxWidth="100%";
      el(pos,"option",t("Automaticky: hlavní, jinak doplněk","Auto: main, else linked")).value="auto";el(pos,"option",t("Hlavní záznam","Main record")).value="main";
      for(const r of candidates)el(pos,"option",r.id).value=r.id;pos.value=spec.position||"auto";
      const choices={};
      for(const [k,l] of [["height",t("Výška","Altitude")],["gps",t("Rychlost GPS","GPS speed")],["speed_auto",t("Rychlost (souhrn)","Speed (overview)")]]){
        const label=el(content,"label",l+" "),select=el(label,"select");select.style.maxWidth="100%";
        el(select,"option",t("Automaticky","Auto")).value="auto";el(select,"option",t("Hlavní záznam","Main record")).value="main";
        for(const r of candidates)el(select,"option",r.id).value=r.id;select.value=spec.parameters?.[k]||"auto";choices[k]=select;
      }
      const status=el(content,"div");el(content,"button",t("Uložit propojení","Save links")).onclick=async()=>{
        const sources=rows.filter(r=>r.check.checked).map(r=>({id:r.id,offset:Number(r.offset.value)}));
        const sourceValue=v=>v==="main"||sources.some(s=>s.id===v)?v:"auto";
        const links={...data.links};if(sources.length)links[ride.id]={sources,position:sourceValue(pos.value),parameters:Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,sourceValue(v.value)]))};else delete links[ride.id];
        try{await settingsRequest(hass,"links",{links});status.textContent=t("Uloženo","Saved");refresh();}catch(e){status.textContent=linkError(e,t);}
      };
    }catch(e){content.textContent=linkError(e,t);loaded=false;}
  };
}
