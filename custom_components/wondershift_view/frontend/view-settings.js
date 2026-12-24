/** Nastavení na serveru HA; klíče se neserializují do dashboardu ani do senzoru. */
export const settingsRequest=(hass,action="get",data)=>hass.callWS({type:"wondershift_view/settings",action,...(data?{data}:{})});
export function sourceURL(s){return String(s.url||"").replaceAll("{api_key}",encodeURIComponent(s.api_key||"")).replaceAll("{key}",encodeURIComponent(s.api_key||"")).replaceAll("{TileMatrix}","{z}").replaceAll("{TileCol}","{x}").replaceAll("{TileRow}","{y}");}
export function mapSources(config,settings){
  const c=config||{}, seen=new Set(),rows=[];
  for(const s of [...(c.base_maps||[]),c.custom_basemap,...(settings?.maps||[])]){
    if(!s?.name||s.enabled===false||seen.has(s.name.toLowerCase()))continue;
    seen.add(s.name.toLowerCase());
    const url=sourceURL(s);
    let allowed=false;
    try{allowed=s.type!=="google"&& !/(^|\.)(googleapis\.com|google\.com|mapy\.cz|mapy\.com)$/i.test(new URL(url).hostname);}catch{}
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
      const show=()=>{
        form.replaceChildren();
        const sel=el(form,"select");el(sel,"option",t("Nový zdroj","New source")).value="-1";
        rows.forEach((s,i)=>el(sel,"option",s.name).value=String(i));
        const editor=el(form,"div");
        const edit=()=>{
          editor.replaceChildren();let index=Number(sel.value);const row=rows[index]||{type:"xyz",enabled:true};
          const fields={};
          for(const [key,label] of [["name",t("Název","Name")],["type",t("Typ","Type")],["url","URL ({api_key})"],["layers",t("Vrstva WMS","WMS layer")],["api_key","API key"],["attribution",t("Zdroj dat","Attribution")],["infourl",t("Podmínky / info","Terms / info")]]){
            const wrap=el(editor,"label",label+" ");const input=el(wrap,key==="type"?"select":"input");
            if(key==="type")for(const type of ["xyz","wmts","wms","google"])el(input,"option",type.toUpperCase()).value=type;
            if(key==="api_key")input.type="password";
            input.value=row[key]|| (key==="type"?"xyz":"");fields[key]=input;
          }
          for(const [key,label] of [["enabled",t("Aktivní","Enabled")],["use_to_export",t("Export povolen licencí","Export allowed by licence")]]){
            const wrap=el(editor,"label");const input=el(wrap,"input");input.type="checkbox";input.checked=row[key]??(key==="enabled");wrap.append(" "+label);fields[key]=input;
          }
          el(editor,"small",t("Klíč je mimo YAML, ne však šifrovaný. U zdrojů se zákazem se export nepovolí.","Key is outside YAML, not encrypted. Export is blocked for restricted sources."));
          const read=()=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.type==="checkbox"?v.checked:v.value.trim()]));
          const save=async(remove=false)=>{
            const next=structuredClone(rows);if(remove)next.splice(index,1);else if(index<0)next.push(read());else next[index]=read();
            try{state=await settingsRequest(hass,"maps",{maps:next});rows.splice(0,rows.length,...state.maps);status.textContent=t("Uloženo","Saved");updated(state);show();}catch(e){status.textContent=e.message;}
          };
          el(editor,"button",t("Uložit zdroj","Save source")).onclick=()=>save();
          if(index>=0)el(editor,"button",t("Odstranit","Remove")).onclick=()=>save(true);
          el(editor,"button",t("Test podkladu","Test source")).onclick=()=>{
            const s=read(),url=sourceURL(s);
            if(s.type==="google"){status.textContent=t("Google vyzkoušej v 3D Replay.","Test Google in 3D Replay.");return;}
            let probe=url.replaceAll("{z}","7").replaceAll("{x}","68").replaceAll("{y}","43");
            if(s.type==="wms"){try{const u=new URL(url);for(const [k,v] of Object.entries({SERVICE:"WMS",REQUEST:"GetMap",VERSION:"1.1.1",LAYERS:s.layers,STYLES:"",SRS:"EPSG:3857",BBOX:"1252344,6261721,1565430,6574807",WIDTH:"256",HEIGHT:"256",FORMAT:"image/png"}))u.searchParams.set(k,v);probe=u.href;}catch{status.textContent="Invalid URL";return;}}
            const img=new Image();img.crossOrigin="anonymous";img.onload=()=>status.textContent=t("Dlaždice načtena (CORS OK).","Tile loaded (CORS OK).");img.onerror=()=>status.textContent=t("Dlaždice nedostupná nebo CORS.","Tile unavailable or CORS.");img.src=probe;
          };
        };
        sel.onchange=edit;edit();
      };show();
    }catch(e){status.textContent=e.message;loaded=false;}
  };
}
export function linksPanel(parent,hass,ride,rides,refresh,t){
  if(!ride.start_at||!ride.duration_s)return;
  const box=el(parent,"details");el(box,"summary",t("Propojené časované záznamy","Linked timed records"));
  const content=el(box,"div");let loaded=false;
  box.ontoggle=async()=>{
    if(!box.open||loaded)return;loaded=true;
    try{
      const data=await settingsRequest(hass),spec=data.links?.[ride.id]||{sources:[],position:"auto"};
      const start=Date.parse(ride.start_at),end=start+ride.duration_s*1000;
      const candidates=rides.filter(r=>r.id!==ride.id&&r.start_at&&r.duration_s&&((Date.parse(r.start_at)<=end&&Date.parse(r.start_at)+r.duration_s*1000>=start)||spec.sources.some(s=>s.id===r.id)));
      const rows=[];
      for(const r of candidates){
        const wrap=el(content,"div"),check=el(wrap,"input");check.type="checkbox";const old=spec.sources.find(s=>s.id===r.id);check.checked=!!old;
        el(wrap,"span"," "+r.id+" · "+new Date(r.start_at).toLocaleString());
        const offset=el(wrap,"input");offset.type="number";offset.min="-86400";offset.max="86400";offset.step="0.1";offset.value=old?.offset||0;offset.title=t("Časový posun (s)","Time shift (s)");offset.style.width="6em";rows.push({id:r.id,check,offset});
      }
      const label=el(content,"label",t("Zdroj polohy","Position source")+" ");const pos=el(label,"select");
      el(pos,"option",t("Automaticky: hlavní, jinak doplněk","Auto: main, else linked")).value="auto";el(pos,"option",t("Hlavní záznam","Main record")).value="main";
      for(const r of candidates)el(pos,"option",r.id).value=r.id;pos.value=spec.position||"auto";
      const choices={};
      for(const [k,l] of [["height",t("Výška","Altitude")],["gps",t("Rychlost GPS","GPS speed")],["speed_auto",t("Rychlost (souhrn)","Speed (overview)")]]){
        const label=el(content,"label",l+" "),select=el(label,"select");
        el(select,"option",t("Automaticky","Auto")).value="auto";el(select,"option",t("Hlavní záznam","Main record")).value="main";
        for(const r of candidates)el(select,"option",r.id).value=r.id;select.value=spec.parameters?.[k]||"auto";choices[k]=select;
      }
      const status=el(content,"div");el(content,"button",t("Uložit propojení","Save links")).onclick=async()=>{
        const sources=rows.filter(r=>r.check.checked).map(r=>({id:r.id,offset:Number(r.offset.value)}));
        const links={...data.links};if(sources.length)links[ride.id]={sources,position:pos.value,parameters:Object.fromEntries(Object.entries(choices).map(([k,v])=>[k,v.value]))};else delete links[ride.id];
        try{await settingsRequest(hass,"links",{links});status.textContent=t("Uloženo","Saved");refresh();}catch(e){status.textContent=e.message;}
      };
    }catch(e){content.textContent=e.message;loaded=false;}
  };
}
