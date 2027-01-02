// Google Map Tiles API pouze pro interaktivní 2D. Tokeny jsou jen v RAM,
// žádné ukládání dlaždic, žádný předstih načítání ani export.
const origin="https://tile.googleapis.com";
const sessions=new Map();
export const googleModes=["roadmap","terrain","satellite"];
export const googleInfo="https://developers.google.com/maps/documentation/tile/overview";
export const blankTile="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

async function json(url,options){
  // Chybové tělo může obsahovat URL s klíčem; ven vracíme pouze HTTP stav.
  const response=await fetch(url,{...options,referrerPolicy:"strict-origin",credentials:"omit"});
  if(!response.ok)throw Error("Google Map Tiles API: HTTP "+response.status);
  return response.json();
}
export async function googleSession(source,language="cs"){
  // Sdílení probíhajícího POST i platného tokenu mezi kartami; obnova podle expiry v sekundách.
  const key=String(source.api_key||"").trim(),mapType=source.google_mode||"roadmap";
  if(!key||!googleModes.includes(mapType))throw Error("Google Map Tiles API: invalid settings");
  const lang=language.startsWith("cs")?"cs-CZ":"en-US",region="CZ";
  const id=JSON.stringify([key,mapType,lang,region]);
  const old=sessions.get(id);
  if(old&&(old.pending||old.expiry>Date.now()/1000+60))return old.promise;
  const entry={pending:true,expiry:0};
  const url=origin+"/v1/createSession?key="+encodeURIComponent(key);
  const body={mapType,language:lang,region,...(mapType==="terrain"?{layerTypes:["layerRoadmap"]}:{})};
  entry.promise=(async()=>{
    const result=await json(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
    const expiry=Number(result.expiry);
    if(typeof result.session!=="string"||!result.session||!Number.isFinite(expiry)||expiry<=Date.now()/1000||![256,512].includes(result.tileWidth)||result.tileHeight!==result.tileWidth)throw Error("Google Map Tiles API: invalid session");
    entry.expiry=expiry;entry.pending=false;
    const query="?session="+encodeURIComponent(result.session)+"&key="+encodeURIComponent(key);
    return {query,url:origin+"/v1/2dtiles/{z}/{x}/{y}"+query,tileSize:result.tileWidth,expiry};
  })().catch(e=>{if(sessions.get(id)===entry)sessions.delete(id);throw e;});
  sessions.set(id,entry);return entry.promise;
}
const lon=value=>((value+180)%360+360)%360-180;
export async function googleViewport(session,bounds,zoom){
  // Pouze aktuální výřez. Souřadnice normalizujeme i přes datovou hranici;
  // celý svět se nezmění na nulovou šířku, zeměpisná šířka zůstává v povoleném rozsahu.
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const z=clamp(Math.round(zoom),0,22),whole=bounds.east-bounds.west>=360;
  const values={zoom:z,north:clamp(bounds.north,-89.999,89.999),south:clamp(bounds.south,-89.999,89.999),east:whole?180:lon(bounds.east),west:whole?-180:lon(bounds.west)};
  const result=await json(origin+"/tile/v1/viewport"+session.query+"&"+new URLSearchParams(values));
  if(typeof result.copyright!=="string"||!result.copyright.trim())throw Error("Google Map Tiles API: missing attribution");
  const levels=(result.maxZoomRects||[]).map(r=>r.maxZoom).filter(n=>Number.isInteger(n)&&n>=0&&n<=22);
  return {copyright:result.copyright,maxZoom:levels.length?Math.min(...levels):z};
}

// Vlastní Leaflet vrstva se vytváří až po získání atribuce aktuálního výřezu.
// Při posunu ji odstraníme, aby se další dlaždice nenačítaly bez správné atribuce.
// Jeden odložený požadavek na ustálený výřez, žádný periodický polling.
export function attachGoogleTiles(L,map,source){
  let layer=null,closed=false,revision=0,delay=null,expiryTimer=null;
  const control=L.control({position:"bottomright"});
  let credit;
  control.onAdd=()=>{
    credit=document.createElement("div");
    credit.style.cssText="background:#fff;color:#202124;padding:3px 6px;font:12px/1.3 sans-serif;max-width:min(280px,70vw);overflow-wrap:anywhere";
    credit.textContent="Google Maps";
    return credit;
  };
  control.addTo(map);
  const clear=()=>{
    revision++;
    clearTimeout(delay);clearTimeout(expiryTimer);
    layer?.remove();layer=null;
    if(credit)credit.textContent="Google Maps";
  };
  const load=async token=>{
    try{
      const session=await googleSession(source,source.language);
      if(closed||token!==revision)return;
      const b=map.getBounds();
      const info=await googleViewport(session,{north:b.getNorth(),south:b.getSouth(),east:b.getEast(),west:b.getWest()},map.getZoom());
      if(closed||token!==revision)return;
      credit.textContent="Google Maps · "+info.copyright;
      layer=L.tileLayer(session.url,{tileSize:256,maxNativeZoom:info.maxZoom,maxZoom:22,keepBuffer:0,updateWhenIdle:true,referrerPolicy:"strict-origin"});
      layer.on("tileerror",()=>{if(!closed&&token===revision)credit.textContent="Google Maps · "+info.copyright+" · "+source.error;});
      layer.addTo(map);
      // Jednorázová obnova při blížícím se expiry; timer je zrušen při posunu/odpojení.
      expiryTimer=setTimeout(schedule,Math.max(1000,(session.expiry-Date.now()/1000-60)*1000));
    }catch{if(!closed&&token===revision){credit.textContent="Google Maps · "+source.error;}}
  };
  function schedule(){
    if(closed)return;
    clear();const token=revision;
    delay=setTimeout(()=>load(token),80);
  }
  map.on("movestart zoomstart",clear);
  map.on("moveend zoomend resize",schedule);
  const destroy=()=>{closed=true;clear();map.off("movestart zoomstart",clear);map.off("moveend zoomend resize",schedule);map.off("unload",destroy);control.remove();};
  map.on("unload",destroy);
  schedule();
  return destroy;
}
