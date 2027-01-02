import {nextExportName,rideExportStem,downloadOptions,loadImage} from "./ride-export.js?v=0.2.12";
import {groupedParameters} from "./analysis-layout.js?v=0.2.12";
import {placeCallouts,paintCallout} from "./marker-layout.js?v=0.2.12";
import {abbreviation,extremeColor,minChoice,choiceKey,choiceEdge,eventColor,eventKey,extremeSvg,extremeStyle,paintExtreme,badgeHeight,markerSize,eventKinds,pairLapNotes,mergeLapMarkers} from "./extreme-markers.js?v=0.2.12";
import {upgradedSportKey} from "./activity-labels.js?v=0.2.12";
/** Samostatný WebGL přehrávač. Knihovny se načítají pouze při otevření. */
import {timedRoute,partialRoute,highlights,visibleHighlights,routeBounds,filmCamera,smoothCamera,cameraElevation,playbackRate,distanceTimeline,advanceReplay} from "./replay-scenes.js?v=0.2.12";
import {mapSources} from "./view-settings.js?v=0.2.12";
// Export je výhradně lokální: soubor s GPS geometrií neobsahuje mapové snímky ani klíče.
export {nextExportName,rideExportStem};
const mp4Types=["video/mp4;codecs=avc1.42E028","video/mp4;codecs=avc1","video/mp4"];
const webmTypes=["video/webm;codecs=vp8","video/webm;codecs=vp9","video/webm"];
export function videoMimeCandidates(Recorder,format="auto"){
  const candidates=format==="mp4"?mp4Types:format==="webm"?webmTypes:[...mp4Types,...webmTypes];
  return candidates.filter(m=>{try{return !!Recorder?.isTypeSupported?.(m);}catch{return false;}});
}
export function startVideoRecorder(Recorder,stream,format,options={}){
  let error;
  for(const mime of videoMimeCandidates(Recorder,format)){
    let recorder;
    try{recorder=new Recorder(stream,{mimeType:mime,videoBitsPerSecond:6000000});
      options.prepare?.(recorder,mime);
      recorder.start(250);return {recorder,mime};
    }catch(e){error=e;if(recorder){recorder.onstop=null;recorder.ondataavailable=null;recorder.onerror=null;try{if(recorder.state!=="inactive")recorder.stop();}catch{}}}
  }
  throw error||Error("No supported video encoder");
}
export function videoExtension(mime){
  const type=String(mime||"").split(";")[0].trim().toLowerCase();
  return type==="video/mp4"?"mp4":type==="video/webm"?"webm":null;
}
export function earthStudioKml(segments,name="WonderShift",labels=["Start","Finish"],markers=[],start=NaN){
  const escape=value=>String(value).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
  const iso=seconds=>{const ms=start+seconds*1000;return Number.isFinite(seconds)&&Number.isFinite(ms)&&Math.abs(ms)<=8640000000000000?new Date(ms).toISOString():"";};
  const description=value=>value?`<description>${escape(value)}</description>`:"";
  const lines=[];
  // Nepřemosťovat výpadky ani neplatnou polohu, nic nestahovat z mapy.
  for(const segment of segments){let line=[];for(const [time,lon,lat] of segment){
    if(Number.isFinite(lon)&&Number.isFinite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=90)line.push({coord:`${lon},${lat}`,time});
    else if(line.length){lines.push(line);line=[];}
  }if(line.length)lines.push(line);}
  if(!lines.length)return null;
  const point=(label,coord,detail="")=>`<Placemark><name>${escape(label)}</name>${description(detail)}<Point><coordinates>${coord}</coordinates></Point></Placemark>`;
  const paths=lines.map(line=>line.length<2?point(name,line[0].coord,iso(line[0].time)):`<Placemark>${description([iso(line[0].time),iso(line.at(-1).time)].filter(Boolean).join(" – "))}<styleUrl>#route</styleUrl><LineString><tessellate>1</tessellate><altitudeMode>clampToGround</altitudeMode><coordinates>${line.map(p=>p.coord).join(" ")}</coordinates></LineString></Placemark>`);
  const extras=markers.filter(m=>Number.isFinite(m.coord?.[0])&&Number.isFinite(m.coord?.[1])&&Math.abs(m.coord[0])<=180&&Math.abs(m.coord[1])<=90).map(m=>point(m.label,m.coord.slice(0,2).join(","),[iso(m.time),m.description].filter(Boolean).join(" · ")));
  const first=lines[0][0],last=lines.at(-1).at(-1);
  return ['<?xml version="1.0" encoding="UTF-8"?>','<kml xmlns="http://www.opengis.net/kml/2.2"><Document>',`<name>${escape(name)}</name>`,description([iso(first.time),iso(last.time)].filter(Boolean).join(" – ")),'<Style id="route"><LineStyle><color>fff1bf04</color><width>5</width></LineStyle></Style>',...paths,point(labels[0],first.coord,iso(first.time)),point(labels[1],last.coord,iso(last.time)),...extras,'</Document></kml>'].join("\n");
}
const el=(p,t,text)=>{const n=document.createElement(t);if(text!=null)n.textContent=text;p.append(n);return n;};
const preference="wondershift-replay3d-v1";
const terrainURL="https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png";
const terrainCredit="Terrain: Mapzen / AWS Open Data · data sources: github.com/tilezen/joerd/blob/master/docs/attribution.md";
const baseCredit="OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors (openstreetmap.org/copyright)";
let maplibrePromise,googlePromise,googleKey;
function script(url){return new Promise((ok,no)=>{const s=document.createElement("script");s.src=url;s.onload=ok;s.onerror=()=>{s.remove();no(new Error("Cannot load map engine"));};document.head.append(s);});}
function libre(){
  if(!maplibrePromise)maplibrePromise=script("/wondershift-view/maplibre-gl.js?v=5.6.1").then(()=>{if(!window.maplibregl)throw Error("MapLibre missing");return window.maplibregl;}).catch(e=>{maplibrePromise=null;throw e;});
  return maplibrePromise;
}
async function google(key){
  if(window.google?.maps?.importLibrary&&googleKey&&googleKey!==key)throw Error("Reload dashboard to change Google API key");
  if(!googlePromise){googleKey=key;googlePromise=(async()=>{
    if(!window.google?.maps?.importLibrary)await script("https://maps.googleapis.com/maps/api/js?key="+encodeURIComponent(key)+"&v=weekly&libraries=maps3d");
    const api=await window.google.maps.importLibrary("maps3d");
    // Marker3DElement je v maps3d; PinElement je volitelný vzhled.
    const pin=await window.google.maps.importLibrary("marker").catch(()=>({}));
    return {...api,PinElement:pin.PinElement};
  })().catch(e=>{googlePromise=null;throw e;});}
  return googlePromise;
}
export function timePosition(points,t){
  if(!points.length)return null;
  let lo=0,hi=points.length;
  while(lo<hi){const m=(lo+hi)>>1;if(points[m][0]<=t)lo=m+1;else hi=m;}
  const a=points[Math.max(0,lo-1)], b=points[Math.min(points.length-1,lo)];
  if(t<a[0]||t>b[0])return Math.min(Math.abs(t-a[0]),Math.abs(t-b[0]))<=2?(Math.abs(t-a[0])<Math.abs(t-b[0])?a:b).slice(1,3):null;
  if(b[0]-a[0]>120||(a[3]!=null&&b[3]!=null&&a[3]!==b[3]))return (t===a[0]?a:t===b[0]?b:null)?.slice(1,3)||null;
  const f=b[0]>a[0]?(t-a[0])/(b[0]-a[0]):0;
  let delta=b[1]-a[1];if(delta>180)delta-=360;if(delta<-180)delta+=360;
  const lon=((a[1]+delta*f+540)%360)-180,lat=a[2]+(b[2]-a[2])*f;
  const heading=(delta===0&&b[2]===a[2])?NaN:(Math.atan2(delta*Math.cos(lat*Math.PI/180),b[2]-a[2])*180/Math.PI+360)%360;
  return [lon,lat,heading];
}
function sample(series,t){
  if(!series?.length)return null;let lo=0,hi=series.length;
  while(lo<hi){const m=(lo+hi)>>1;if(series[m][0]<=t)lo=m+1;else hi=m;}
  const a=series[Math.max(0,lo-1)],b=series[Math.min(series.length-1,lo)];
  const p=Math.abs(t-a[0])<=Math.abs(t-b[0])?a:b;
  return Math.abs(t-p[0])<=Math.max(3,Math.min(60,(b[0]-a[0])/2))?p[1]:null;
}
function mapAttribution(value){
  const raw=String(value||"");
  if(!/<[ai]\b|<img\b/i.test(raw))return raw.replace(/<[^>]*>/g,"");
  const parsed=new DOMParser().parseFromString(raw,"text/html");
  const escape=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const safeURL=v=>{try{const u=new URL(v);return ["https:","http:"].includes(u.protocol)?escape(u.href):"";}catch{return "";}};
  const render=n=>{
    if(n.nodeType===3)return escape(n.textContent);
    const children=[...n.childNodes].map(render).join("");
    if(n.nodeName==="A"){const href=safeURL(n.getAttribute("href"));return href?'<a href="'+href+'" target="_blank" rel="noopener noreferrer">'+children+'</a>':children;}
    if(n.nodeName==="IMG"){const src=safeURL(n.getAttribute("src"));return src?'<img src="'+src+'" alt="'+escape(n.getAttribute("alt")||"")+'" style="height:30px;vertical-align:middle">':"";}
    if(n.nodeName==="SCRIPT"||n.nodeName==="STYLE")return "";
    return children;
  };
  return [...parsed.body.childNodes].map(render).join("");
}
function rasterSource(s){
  let url=s.url;
  if(s.type==="wms"){
    const u=new URL(url);
    for(const [k,v] of Object.entries({SERVICE:"WMS",REQUEST:"GetMap",VERSION:"1.1.1",LAYERS:s.layers,STYLES:"",SRS:"EPSG:3857",BBOX:"WS_BBOX",WIDTH:"256",HEIGHT:"256",FORMAT:"image/png",TRANSPARENT:"false"}))u.searchParams.set(k,v);
    url=u.href.replace("WS_BBOX","{bbox-epsg-3857}");
  }
  return {version:8,sources:{base:{type:"raster",tiles:[url],tileSize:256,...(s.maxNativeZoom?{maxzoom:s.maxNativeZoom}:{}),attribution:mapAttribution(s.attribution)}},layers:[{id:"base",type:"raster",source:"base"}]};
}
export async function openReplay(parent,{summary,samples,tracks,series,meta,events=[],settings,config,hass,t,close}){
  let pref={};try{pref=JSON.parse(localStorage.getItem(preference)||"{}");}catch{}
  const root=el(parent,"section");root.style.cssText="position:fixed;inset:0;z-index:10000;background:var(--card-background-color,#141a22);display:flex;flex-direction:column;overflow:auto;padding:8px;box-sizing:border-box;color:var(--primary-text-color,#fff)";
  const bar=el(root,"div");bar.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center";
  const title=el(bar,"strong","WonderShift · 3D Replay");
  const exit=el(bar,"button",t("Zavřít","Close"));exit.onclick=close;
  const styleLink=el(root,"link");styleLink.rel="stylesheet";styleLink.href="/wondershift-view/maplibre-gl.css?v=5.6.1";
  const sources=[{name:"OpenFreeMap",type:"vector",use_to_export:true,attribution:baseCredit},...mapSources(config?.map_card,settings).filter(s=>s.type!=="google2d")];
  const selector=el(bar,"select");sources.forEach((s,i)=>el(selector,"option",s.name).value=String(i));
  selector.value=String(Math.max(0,sources.findIndex(s=>s.name===pref.source)));
  const field=(p,label,type,initial)=>{const wrap=el(p,"label",label+" ");const n=el(wrap,"input");n.type=type;if(type==="checkbox")n.checked=initial;else n.value=initial;return n;};
  const camera=el(bar,"select");
  for(const [v,l] of [["follow",t("Sledování jízdy","Ride follow")],["film",t("Filmový průlet","Cinematic flyover")]])el(camera,"option",l).value=v;
  camera.value=pref.camera==="film"?"film":"follow";camera.setAttribute("aria-label",t("Režim kamery","Camera mode"));
  const follow=field(bar,t("Sledovat","Follow"),"checkbox",pref.follow!==false);
  const preset=el(bar,"button",t("Plynulý průlet","Smooth flyover"));
  preset.title=t("Sledování trasy, klidná kamera, postupné kreslení a značky","Route tracking, steady camera, route reveal and highlights");
  const tilt=field(bar,t("Náklon kamery","Camera tilt"),"range",pref.tilt??60);tilt.min=0;tilt.max=80;
  const zoom=field(bar,t("Přiblížení","Zoom"),"range",pref.zoom??13);zoom.min=6;zoom.max=18;zoom.step=.1;
  const quality=el(bar,"select");for(const [v,l] of [["low",t("Úsporná","Low")],["high",t("Běžná","Normal")]])el(quality,"option",l).value=v;quality.value=pref.quality||"high";
  const stage=el(root,"div");stage.style.cssText="position:relative;min-height:300px;flex:1;background:#172b32;overflow:hidden";
  const host=el(stage,"div");host.style.cssText="position:absolute;inset:0";
  const overlay=el(stage,"canvas");overlay.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  const credit=el(stage,"div");credit.style.cssText="position:absolute;bottom:0;left:0;max-width:85%;background:#000a;color:white;font:10px sans-serif;padding:3px;pointer-events:none";
  const controls=el(root,"div");controls.style.cssText="display:flex;align-items:center;gap:6px;flex-wrap:wrap";
  const play=el(controls,"button",t("Přehrát","Play"));
  const start=Date.parse(summary.start_at),duration=Number(summary.duration_s)||0;
  const segments=timedRoute(samples,start),points=segments.flat();
  const bounds=routeBounds(segments),timeline=distanceTimeline(segments);
  const slider=el(controls,"input");slider.type="range";slider.min=0;slider.max=duration;slider.step=.1;slider.value=0;slider.style.flex="1";
  const clock=el(controls,"span");const rate=el(controls,"select");
  for(const n of [.25,.5,1,2,5,10,30,60,120,240])el(rate,"option",n+"×").value=String(n);
  for(const n of [60,120,300])el(rate,"option",t("Délka","Duration")+" "+n/60+" min").value="duration:"+n;
  for(const n of [60,120,300])el(rate,"option",t("Podle vzdálenosti","By distance")+" "+n/60+" min").value="linear:"+n;
  rate.value=String(pref.rate||10);if(!rate.value)rate.value="10";
  const speed=()=>recording?.rate??playbackRate(rate.value,duration);
  const status=el(root,"div");status.setAttribute("role","status");
  const downloadResult=(blob,filename,message)=>downloadOptions(status,blob,filename,hass,t,message);
  const miniPanel=el(root,"details");el(miniPanel,"summary",t("Mini – vzhled a parametry","Mini – layout and parameters"));
  const keys=Object.keys(series).filter(k=>k!=="elevation"&&series[k]?.length&&typeof series[k][0]?.[1]==="number");
  const names=k=>meta[k]?.label||({speed_auto:t("Rychlost","Speed"),can:"CAN",gps:"GPS",height:t("Výška","Height"),elevation:t("Výška","Elevation"),rpm:"RPM"}[k]||k);
  const unit=k=>meta[k]?.unit||({speed_auto:"km/h",can:"km/h",gps:"km/h",height:"m",elevation:"m",rpm:"rpm"}[k]||"");
  // Pevné desetinné pozice brání poskakování čísla při změně hodnot.
  const defaultDecimals=k=>({rpm:0,bpm:0,"%":0,"°":0,m:0,"km/h":1,"m/s":1,"°C":1,bar:2,V:1,A:1,W:0}[unit(k)]??1);
  const decimalCount=m=>Number.isInteger(m.decimals)?Math.min(3,Math.max(0,m.decimals)):defaultDecimals(m.key);
  const fixedFormats=Array.from({length:4},(_,n)=>new Intl.NumberFormat(t("cs-CZ","en-US"),{minimumFractionDigits:n,maximumFractionDigits:n,useGrouping:false}));
  let mini=Array.isArray(pref.mini)?pref.mini.slice(0,8).map(m=>({...m,key:upgradedSportKey(m.key,keys)})):["speed_auto","rpm","height"].filter(k=>keys.includes(k)).map((k,i)=>({key:k,type:"number",x:2+i*25,y:4,size:23,opacity:80,max: k==="rpm"?10000:200}));
  const showMini=field(controls,"Mini","checkbox",pref.showMini!==false);
  const scenePanel=el(root,"details");el(scenePanel,"summary",t("Průlet a značky","Flyover and highlights"));
  const sceneRow=el(scenePanel,"div");sceneRow.style.cssText="display:flex;flex-wrap:wrap;gap:12px;padding:8px 0";
  const reveal=field(sceneRow,t("Postupně vykreslit trasu","Reveal route progressively"),"checkbox",pref.reveal===true);
  const finishOverview=field(sceneRow,t("Celá trasa na konci","Overview at finish"),"checkbox",pref.finishOverview===true);
  const showHighlights=field(sceneRow,t("Zobrazit značky","Show highlights"),"checkbox",pref.showHighlights===true);
  const markerGrid=el(scenePanel,"div");markerGrid.style.cssText="display:grid;gap:5px";
  const note=el(scenePanel,"small",t("Značky se objeví při průjezdu bodem a v celkovém pohledu. Zobrazují jen skutečně zaznamenané hodnoty s platnou polohou.","Highlights appear near their passage time and in the overview. Only recorded values with a valid position are shown."));
  let chosen=new Set(Array.isArray(pref.highlightKeys)?pref.highlightKeys.map(k=>choiceEdge(k)==="min"?minChoice(upgradedSportKey(choiceKey(k),keys)):upgradedSportKey(k,keys)):["@start","@finish","speed_auto","height"]);
  const eventPairs=pairLapNotes(events);
  const convertEvents=items=>items.filter(m=>eventKinds.includes(m.properties?.kind)&&m.properties.Čas&&Number.isFinite(Date.parse(m.properties.Čas))&&m.geometry?.coordinates?.slice(0,2).every(Number.isFinite)).map(m=>({key:"@event:"+m.properties.kind,note:(m.properties.kind==="note"||(m.properties.kind==="lap"&&m.properties.Hodnota))?String(m.properties.Hodnota||m.properties.Název||"").slice(0,16):null,description:m.properties.Poznámka||"",time:(Date.parse(m.properties.Čas)-start)/1000,coord:m.geometry.coordinates.slice(0,2)}));
  const eventMarks=convertEvents(events);
  for(const kind of ["lap","note"])if(!Array.isArray(pref.highlightKeys)||!pref.eventChoices?.includes(kind))chosen.add("@event:"+kind);
  const markName=k=>k==="@event:abs"?t("Zásah ABS","ABS intervention"):k==="@event:lap"?"LAP":k==="@event:note"?t("Poznámka","Note"):k==="@start"?t("Start","Start"):k==="@finish"?t("Cíl","Finish"):choiceEdge(k)==="min"?t("Min.","Min.")+" "+names(choiceKey(k)):(/lean/i.test(k)?t("Největší náklon","Greatest lean"):t("Max.","Max.")+" "+names(k));
  let marks=[];
  const updateMarks=()=>{marks=highlights(series,segments,Array.from(chosen).filter(k=>k==="@start"||k==="@finish"||(keys.includes(choiceKey(k))&&!eventKey(choiceKey(k)))));marks.push(...convertEvents(mergeLapMarkers(events.filter(m=>chosen.has("@event:"+m.properties.kind)),eventPairs)));};
  const markerKeys=["@start","@finish",...new Set(eventMarks.map(m=>m.key)),...keys.filter(k=>!eventKey(k)).flatMap(k=>[k,minChoice(k)])];
  for(const group of groupedParameters(markerKeys,k=>k,t)){
    const section=el(markerGrid,"details");section.open=["route","gps","moto"].includes(group.id);
    el(section,"summary",group.label);
    const grid=el(section,"div");grid.style.cssText="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));gap:5px";
    for(const k of group.items){const n=field(grid,markName(k),"checkbox",chosen.has(k));
      n.onchange=()=>{n.checked?chosen.add(k):chosen.delete(k);updateMarks();save();draw();};}
  }
  updateMarks();
  const save=()=>localStorage.setItem(preference,JSON.stringify({camera:camera.value,reveal:reveal.checked,finishOverview:finishOverview.checked,showHighlights:showHighlights.checked,highlightKeys:[...chosen],eventChoices:["lap","note"],source:sources[Number(selector.value)]?.name,follow:follow.checked,tilt:+tilt.value,zoom:+zoom.value,quality:quality.value,rate:rate.value,mini,showMini:showMini.checked}));
  let map=null,googleMap=null,googleApi=null,googleLines=[],googleMarkers=[],googlePosition=null,markerSignature="",routeStamp=null,sceneOverview=false,loaded=false,disposed=false,at=0,playing=false,frame=0,last=0,previousHeading=0,recording=null,generation=0;
  let cameraState=null,cameraTime=0,lastGoogleDraw=-Infinity,googleLastView=null,exportMapError=null;
  const resetCamera=()=>{cameraState=null;cameraTime=0;googleLastView=null;lastGoogleDraw=-Infinity;};
  const updateMini=()=>{
    miniPanel.querySelectorAll(".ws-minirow").forEach(n=>n.remove());
    mini.forEach((m,index)=>{
      if(!keys.includes(m.key))return;
      const row=el(miniPanel,"div");row.className="ws-minirow";row.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
      const key=el(row,"select");for(const group of groupedParameters(keys,k=>k,t)){const opts=el(key,"optgroup");opts.label=group.label;for(const k of group.items)el(opts,"option",names(k)).value=k;}key.value=m.key;
      if(key.selectedIndex<0)key.value=keys[0]||"";
      key.onchange=()=>{m.key=key.value;save();updateMini();draw();};
      const mode=el(row,"select");for(const [v,l] of [["number",t("Číslo","Number")],["gauge",t("Budík","Gauge")],["bar",t("Sloupec","Bar")],["graph",t("Graf","Graph")]])el(mode,"option",l).value=v;mode.value=m.type;mode.onchange=()=>{m.type=mode.value;save();draw();};
      for(const [k,label,min,max] of [["x","X %",0,95],["y","Y %",0,90],["size",t("Velikost %","Size %"),3,60],["opacity",t("Krytí %","Opacity %"),0,100],["max","Max",1,100000]]){
        const inp=field(row,label,"number",m[k]);inp.min=min;inp.max=max;inp.style.width="5em";inp.onchange=()=>{m[k]=Math.max(min,Math.min(max,Number(inp.value)||min));inp.value=m[k];save();draw();};
      }
      const decimals=field(row,t("Desetinná místa","Decimals"),"number",decimalCount(m));
      decimals.min=0;decimals.max=3;decimals.step=1;decimals.style.width="4em";
      decimals.onchange=()=>{m.decimals=Math.min(3,Math.max(0,Math.round(Number(decimals.value)||0)));decimals.value=m.decimals;save();draw();};
      el(row,"button","×").onclick=()=>{mini.splice(index,1);save();updateMini();draw();};
    });
    let add=miniPanel.querySelector("button.ws-add");
    if(!add){add=el(miniPanel,"button",t("Přidat Mini","Add Mini"));add.className="ws-add";}
    add.disabled=mini.length>=8||!keys.length;add.title=t("Nezobrazené Mini z jiných jízd zůstávají uložené (celkem nejvýše 8).","Mini unavailable on this ride are retained (maximum 8 total).");add.onclick=()=>{mini.push({key:keys[0],type:"number",x:5,y:65,size:23,opacity:80,max:200});save();updateMini();draw();};
    miniPanel.append(add);
  };
  const fullLines=tracks.filter(x=>x.points.length>1).map(x=>x.points);
  const geoLines=lines=>({type:"FeatureCollection",features:lines.map(coords=>({type:"Feature",properties:{},geometry:{type:"LineString",coordinates:coords}}))});
  const markColor=m=>m.key.startsWith("@event:")?eventColor:m.key==="@start"?"#15803d":m.key==="@finish"?"#b91c1c":extremeColor(choiceEdge(m.key));
  const badgeStyle=m=>m.key.startsWith("@event:")?extremeStyle(m.key.slice(7)):m.value==null?null:extremeStyle(choiceEdge(m.key)+"_param:"+choiceKey(m.key));
  const badgeValue=m=>m.note?{number:m.note,unit:""}:m.value==null?null:{number:fixedFormats[defaultDecimals(choiceKey(m.key))].format(m.value),unit:unit(choiceKey(m.key))};
  const labelMark=m=>m.key.startsWith("@event:")?markName(m.key)+(m.note?" · "+m.note:""):m.value==null?markName(m.key):(choiceEdge(m.key)==="min"?"▼ ":"▲ ")+abbreviation(choiceKey(m.key))+" · "+badgeValue(m).number+" "+badgeValue(m).unit;
  function overviewCamera(){
    if(!bounds)return {center:points[0]?.slice(1,3)||[0,0],zoom:+zoom.value};
    const [[west,south],[east,north]]=bounds;
    // Střed a měřítko podle rozsahu Web Mercator; rezerva pro perspektivu a popisky.
    const merc=lat=>Math.log(Math.tan(Math.PI/4+Math.max(-85,Math.min(85,lat))*Math.PI/360));
    const dx=Math.max(.00002,(east-west)/360),dy=Math.max(.00002,(merc(north)-merc(south))/(2*Math.PI));
    return {center:[(west+east)/2,(south+north)/2],zoom:Math.min(17,Math.max(1,Math.log2(Math.min((stage.clientWidth||640)*.60/dx,(stage.clientHeight||360)*.55/dy)/512)))};
  }
  // Aktualizujeme podle času záznamu, ne kamery. Novější Google používá path,
  // starší vydání coordinates. Čára zůstane vidět i za 3D geometrií mapy.
  function updateRoute(){
    const stamp=!reveal.checked?"full":at>=duration?"end":!playing?"paused:"+at:Math.floor(at/Math.max(.15,speed()*.18));
    if(!loaded||stamp===routeStamp)return;
    const lines=reveal.checked?partialRoute(segments,at):fullLines;
    if(map){
      const route=map.getSource("route");if(!route)return;
      route.setData(geoLines(lines));
    }else if(googleMap&&googleApi){
      while(googleLines.length>lines.length)googleLines.pop().remove();
      lines.forEach((coords,i)=>{
        const positions=coords.map(([lng,lat])=>({lat,lng}));
        let line=googleLines[i];
        if(!line){
          line=new googleApi.Polyline3DElement({strokeColor:"#00c9ff",strokeWidth:5,altitudeMode:"CLAMP_TO_GROUND",drawsOccludedSegments:true});
          // Nastavit geometrii před připojením elementu do mapy.
          if("path" in line)line.path=positions;else line.coordinates=positions;
          googleMap.append(line);googleLines.push(line);
        }else if("path" in line)line.path=positions;else line.coordinates=positions;
      });
    }else return;
    routeStamp=stamp;
  }
  function updateGooglePosition(p){
    if(!googleMap||!googleApi)return;
    if(!p){googlePosition?.remove();googlePosition=null;return;}
    const position={lat:p[1],lng:p[0],altitude:3};
    if(!googlePosition){
      const Marker=googleApi.Marker3DElement;
      if(!Marker)return;
      googlePosition=new Marker({position,altitudeMode:"RELATIVE_TO_GROUND",drawsWhenOccluded:true,sizePreserved:true,zIndex:1000});
      if(googleApi.PinElement){
        try{googlePosition.append(new googleApi.PinElement({background:"#ff8b23",borderColor:"#ffffff",glyphColor:"#ffffff",scale:.9}));}catch{}
      }
      googleMap.append(googlePosition);
    }else googlePosition.position=position;
  }
  function applyGoogleCamera(view){
    const height= cameraElevation(series.height||series.elevation,at);
    const center={lat:view.center[1],lng:((view.center[0]+540)%360)-180};
    if(height!=null)center.altitude=height;
    // Do mapy neposíláme stejné hodnoty opakovaně.
    const last=googleLastView;
    if(!last||last.lat!==center.lat||last.lng!==center.lng||last.altitude!==center.altitude)googleMap.center=center;
    const heading=(view.bearing+360)%360,range=40000000/2**view.zoom;
    if(!last||last.heading!==heading)googleMap.heading=heading;
    if(!last||last.tilt!==view.pitch)googleMap.tilt=view.pitch;
    if(!last||last.range!==range)googleMap.range=range;
    googleLastView={...center,heading,tilt:view.pitch,range};
  }
  function activeMarks(){return showHighlights.checked?visibleHighlights(marks,at,speed(),sceneOverview):[];}
  function updateGoogleMarks(){
    if(!googleMap||!googleApi)return;
    const active=activeMarks(),signature=JSON.stringify(active);
    if(signature===markerSignature)return;markerSignature=signature;
    googleMarkers.forEach(n=>n.remove());googleMarkers=[];
    if(!googleApi.Marker3DElement&&!googleApi.MarkerElement)return;
    for(const m of active){
      const [lng,lat]=m.coord;
      const style=badgeStyle(m);
      // V novém Google API je vlastní HTML značka dostupná; starší verze
      // zachovají ověřené nativní špendlíky s textem včetně jednotky.
      if(style&&googleApi.MarkerElement){
        try{
          const n=new googleApi.MarkerElement({position:{lat,lng,altitude:3},altitudeMode:"RELATIVE_TO_GROUND",anchorLeft:"-50%",anchorTop:"-100%",title:labelMark(m)});
          const visual=document.createElement("div");visual.style.cssText="line-height:0;pointer-events:none";visual.innerHTML=extremeSvg(style,badgeValue(m),24);n.append(visual);googleMap.append(n);googleMarkers.push(n);continue;
        }catch{}
      }
      if(!googleApi.Marker3DElement)continue;
      const n=new googleApi.Marker3DElement({position:{lat,lng,altitude:Math.max(20,40000000/2**(+zoom.value)*.025)},altitudeMode:"RELATIVE_TO_GROUND",extruded:true,label:labelMark(m),drawsWhenOccluded:true,sizePreserved:true});
      if(googleApi.PinElement){try{n.append(new googleApi.PinElement({background:markColor(m),borderColor:"#ffffff",glyphColor:"#ffffff"}));}catch{}}
      googleMap.append(n);googleMarkers.push(n);
    }
  }
  // Značky MapLibre kreslíme do sdíleného plátna; stejný výpočet používá export.
  function drawMarks(ctx,w,h,crop){
    if(!map||!loaded)return;
    const sw=stage.clientWidth||1,sh=stage.clientHeight||1;
    const sx=crop?crop.scale:w/sw,sy=crop?crop.scale:h/sh;
    const x0=crop?crop.x:0,y0=crop?crop.y:0;
    // Google SVG má 36 CSS px; MapLibre stejně, nezávisle na velikosti monitoru.
    // Poměr plátna/CSS zachová rozměry i na HiDPI a při video exportu.
    const scale=crop?crop.scale:Math.min(sx,sy);
    const font=11*scale;
    ctx.font="bold "+font+"px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
    const items=activeMarks().map(m=>{
      const p=map.project(m.coord),x=p.x*sx-x0,y=p.y*sy-y0;
      const label=labelMark(m),style=badgeStyle(m),value=badgeValue(m);
      const size=markerSize*scale;
      return {m,x,y,label,style,value,size,w:style?size:Math.min(w-8,ctx.measureText(label).width+18*scale),h:style?badgeHeight(value)*size/markerSize:font*1.9};
    });
    const placements=placeCallouts(items,w,h,{gap:24*scale,clearance:5*scale,padding:3*scale});
    items.forEach((item,i)=>{
      const placed=placements[i];if(!placed)return;
      const {m,label,style,value,size,w:bw,h:bh}=item,{cx,top}=placed;
      paintCallout(ctx,placed,markColor(m),1.5*scale);
      if(style){paintExtreme(ctx,cx,top+size/2,style,size,value);}
      else{ctx.fillStyle="#fffffff5";ctx.strokeStyle=markColor(m);ctx.fillRect(cx-bw/2,top,bw,bh);ctx.strokeRect(cx-bw/2,top,bw,bh);ctx.fillStyle=markColor(m);ctx.fillText(label,cx,top+bh/2,bw-10*scale);}
    });
    ctx.textBaseline="alphabetic";
  }
  function drawOverlay(ctx,w,h,credits=false,crop=null,logos=[]){
    ctx.clearRect(0,0,w,h);
    if(showHighlights.checked)drawMarks(ctx,w,h,crop);
    if(showMini.checked)for(const m of mini){
      if(!keys.includes(m.key))continue;
      const size=w*m.size/100,x=Math.min(w-size,w*m.x/100),pixelScale=crop?crop.scale:Math.min(w/(stage.clientWidth||1),h/(stage.clientHeight||1)),height=Math.max(20*pixelScale,size*.58),y=Math.min(h-height,h*m.y/100),v=sample(series[m.key],at);
      ctx.fillStyle="rgba(15,27,34,"+m.opacity/100+")";ctx.fillRect(x,y,size,height);
      ctx.textAlign="center";ctx.textBaseline="alphabetic";ctx.font=Math.max(6*pixelScale,size*.09)+"px sans-serif";ctx.fillStyle="#e0eef4";ctx.fillText(names(m.key).slice(0,42),x+size/2,y+height*.30,size*.94);
      ctx.fillStyle="#82d8f4";ctx.strokeStyle="#82d8f4";ctx.lineWidth=Math.max(2,size*.025);
      const f=v==null?0:Math.min(1,Math.max(0,v/(m.max||1)));
      if(m.type==="bar"){ctx.fillStyle="#294454";ctx.fillRect(x+size*.08,y+height*.35,size*.84,height*.18);ctx.fillStyle="#82d8f4";ctx.fillRect(x+size*.08,y+height*.35,size*.84*f,height*.18);}
      if(m.type==="gauge"){ctx.beginPath();ctx.arc(x+size/2,y+height*.73,size*.31,Math.PI,2*Math.PI);ctx.strokeStyle="#294454";ctx.stroke();ctx.beginPath();ctx.arc(x+size/2,y+height*.73,size*.31,Math.PI,Math.PI*(1+f));ctx.strokeStyle="#82d8f4";ctx.stroke();}
      if(m.type==="graph"){const all=series[m.key]||[];let lo=0,hi=all.length;while(lo<hi){const mid=(lo+hi)>>1;if(all[mid][0]<at-60)lo=mid+1;else hi=mid;}const dat=[];for(let i=lo;i<all.length&&all[i][0]<=at;i++)dat.push(all[i]);ctx.beginPath();dat.forEach(([tt,vv],i)=>{const xx=x+size*.06+(tt-at+60)/60*size*.88,yy=y+height*.61-Math.max(0,Math.min(1,vv/m.max))*height*.31;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);});ctx.stroke();}
      ctx.fillStyle="#82d8f4";ctx.font="bold "+Math.max(8*pixelScale,size*(m.type==="number"?.24:.12))+"px sans-serif";
      ctx.fillText(v==null?"—":fixedFormats[decimalCount(m)].format(v)+" "+unit(m.key),x+size/2,y+height*(m.type==="number"?.72:.90),size*.92);
    }
    const p=timePosition(points,at);if(!p){ctx.fillStyle="#000b";ctx.fillRect(0,h/2-18,w,36);ctx.textAlign="center";ctx.font="16px sans-serif";ctx.fillStyle="white";ctx.fillText(t("Bez platné polohy","No valid position"),w/2,h/2+5);}
    if(credits){
      // Atribuce snímků zahrnuje také loga; jejich velikost je nejméně 30 px.
      const footer=logos.length?76:40;
      ctx.textAlign="left";ctx.font=Math.max(10,w*.01)+"px sans-serif";ctx.fillStyle="white";ctx.fillRect(0,h-footer,w,footer);
      let left=6;for(const image of logos){const width=30*image.width/image.height;ctx.drawImage(image,left,h-footer+2,width,30);left+=width+6;}
      ctx.fillStyle="#111";ctx.fillText(String(sources[+selector.value]?.attribution||baseCredit).replace(/<[^>]*>/g,""),6,h-24,w-12);ctx.fillText(terrainCredit,6,h-8,w-12);
    }
  }
  function draw(){
    if(disposed)return;slider.value=String(at);clock.textContent=new Date(start+at*1000).toLocaleTimeString();
    const p=timePosition(points,at);
    sceneOverview=false;
    const now=performance.now(),dt=cameraTime?Math.max(0,Math.min(1,(now-cameraTime)/1000)):0;
    cameraTime=now;
    // Google zvládá lépe souvislé změny kamery do 30 Hz, bez nové animace na každý snímek.
    const googleDue=!playing||now-lastGoogleDraw>=32;
    if(googleMap&&googleDue){updateGooglePosition(p);lastGoogleDraw=now;}
    if(p){
      const [lon,lat,bearing]=p;
      // Směr přes širší časové okno omezuje změny kvůli GPS šumu a jednotlivým bodům.
      const window=Math.max(2,speed()*.8);
      const behind=timePosition(points,Math.max(0,at-window)),ahead=timePosition(points,Math.min(duration,at+window));
      if(behind&&ahead){
        const dx=(((ahead[0]-behind[0]+540)%360)-180)*Math.cos(lat*Math.PI/180),dy=ahead[1]-behind[1];
        if(Math.hypot(dx,dy)>.000035)previousHeading=Math.atan2(dx,dy)*180/Math.PI;
      }else if(!cameraState&&Number.isFinite(bearing))previousHeading=bearing;
      const cinematic=camera.value==="film",end=finishOverview.checked;
      const target=follow.checked&&(cinematic||end)?filmCamera({at,duration,rate:speed(),position:p,heading:previousHeading,zoom:+zoom.value,tilt:+tilt.value,overview:overviewCamera(),finishOverview:end,cinematic}):{center:[lon,lat],bearing:previousHeading,pitch:+tilt.value,zoom:+zoom.value,overview:false};
      const view=playing&&at<duration?smoothCamera(cameraState,target,dt):target;
      cameraState=view;sceneOverview=target.overview;
      if(map&&loaded){map.getSource("position")?.setData({type:"Feature",geometry:{type:"Point",coordinates:[lon,lat]},properties:{}});if(follow.checked)map.jumpTo({center:view.center,bearing:view.bearing,pitch:view.pitch,zoom:view.zoom});}
      if(googleMap&&follow.checked&&googleDue)applyGoogleCamera(view);
    }else{
      cameraState=null;
      if(map&&loaded)map.getSource("position")?.setData({type:"FeatureCollection",features:[]});
      if(follow.checked&&finishOverview.checked&&at>=duration&&bounds){
        sceneOverview=true;const v=overviewCamera(),view={center:v.center,zoom:v.zoom,bearing:0,pitch:35};
        if(map&&loaded)map.jumpTo({center:v.center,zoom:v.zoom,bearing:0,pitch:35});
        if(googleMap)applyGoogleCamera(view);
      }
    }
    updateRoute();updateGoogleMarks();
    const w=stage.clientWidth||1,h=stage.clientHeight||1,dpr=quality.value==="high"?Math.min(devicePixelRatio||1,2):1;
    if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr);}
    drawOverlay(overlay.getContext("2d"),overlay.width,overlay.height);
  }
  function paintRecording(r){
    const c=r.canvas,ctx=c.getContext("2d"),src=map.getCanvas();
    const scale=Math.max(c.width/src.width,c.height/src.height),sw=c.width/scale,sh=c.height/scale;
    ctx.drawImage(src,(src.width-sw)/2,(src.height-sh)/2,sw,sh,0,0,c.width,c.height);
    drawOverlay(r.layer.getContext("2d"),c.width,c.height,true,{scale:scale*src.width/(stage.clientWidth||1),x:(src.width-sw)*scale/2,y:(src.height-sh)*scale/2},r.logos);ctx.drawImage(r.layer,0,0);
    r.stream.getVideoTracks()[0]?.requestFrame?.();
  }
  // Render only the real current viewport. No speculative tile requests.
  // Pause MediaRecorder while missing tiles load so the exported timeline
  // does not contain network waits or jump ahead in the ride.
  function recordFrame(now,r){
    if(now-(r.lastPaint??-Infinity)<1000/r.fps-1 && !r.waiting)return;
    try{
      if(exportMapError)throw Error(exportMapError);
      if(!r.waiting){
        if(playing){
          const elapsed=Math.max(0,Math.min(1,(now-(r.lastPaint??last))/1000));
          at=advanceReplay(r.mode,timeline,at,elapsed,r.from,r.end);
          draw();
        }
        map.redraw();
      }
      if(exportMapError)throw Error(exportMapError);
      const ready=typeof map.areTilesLoaded!=="function"||map.areTilesLoaded();
      if(!ready){
        if(!r.waiting){
          r.waiting=true;r.waitStart=now;r.holds=(r.holds||0)+1;
          if(r.recorder.state==="recording"&&r.recorder.pause)r.recorder.pause();
          else throw Error(t("Enkodér neumí bezpečně čekat na mapu.","Encoder cannot safely wait for map."));
        }
        if(now-r.waitStart>=15000)throw Error(t("Mapa se nedonačetla. Export zrušen; zkus menší přiblížení nebo nižší rychlost.","Map did not load. Export cancelled; try lower zoom or slower playback."));
        status.textContent=t("Čekám na mapu · ","Waiting for map · ")+Math.round((at-r.from)/(r.end-r.from)*100)+" %";
        return;
      }
      if(r.waiting){
        if(r.recorder.state==="paused"){r.recorder.resume();return;}
        if(r.recorder.state!=="recording")return;
        r.waiting=false;cameraTime=now;map.redraw();
        if(map.areTilesLoaded&&!map.areTilesLoaded()){r.waiting=true;r.waitStart=now;r.recorder.pause();return;}
      }
      r.lastPaint=now;
      paintRecording(r);
      status.textContent=t("Nahrávám · ","Recording · ")+Math.round((at-r.from)/(r.end-r.from)*100)+" %";
      if(at>=r.end){
        if(finishOverview.checked&&follow.checked&&r.end>=duration){
          playing=false;r.holdUntil??=now+1800;if(now>=r.holdUntil)finishRecord();
        }else finishRecord();
      }
    }catch(e){r.discard=true;finishRecord();status.textContent=String(e.message||e);}
  }
  function tick(now){
    if(disposed)return;
    if(recording&&map&&loaded)recordFrame(now,recording);
    else if(playing&&!preparing){
      at=advanceReplay(rate.value,timeline,at,Math.max(0,Math.min(1,(now-last)/1000)),0,duration);
      if(at>=duration){playing=false;play.textContent=t("Přehrát","Play");}
      draw();
    }
    last=now;frame=requestAnimationFrame(tick);
  }
  const load=async()=>{const token=++generation;loaded=false;map?.remove();map=null;googleMap=null;googleApi=null;googleLines=[];googleMarkers=[];googlePosition=null;markerSignature="";routeStamp=null;resetCamera();host.replaceChildren();video.disabled=true;const source=sources[+selector.value];credit.textContent="";status.textContent=t("Načítám mapu…","Loading map…");save();
    try{
      const p=timePosition(points,at)||points[0]?.slice(1,3);if(!p)throw Error(t("Chybí časovaná poloha","No timed position"));
      if(source.type==="google"){
        const api=await google(source.api_key);if(disposed||token!==generation)return;
        googleApi=api;const elevation=cameraElevation(series.height||series.elevation,at);googleMap=new api.Map3DElement({center:{lat:p[1],lng:p[0],...(elevation==null?{}:{altitude:elevation})},range:40000000/2**(+zoom.value),tilt:+tilt.value,mode:"HYBRID"});googleMap.style.cssText="width:100%;height:100%";
        // Po prvním dokončení scény vynutit obnovení geometrie (též při výměně podkladu).
        const currentMap=googleMap;
        const ready=event=>{if(!event.isSteady||disposed||token!==generation||googleMap!==currentMap)return;
          currentMap.removeEventListener("gmp-steadychange",ready);routeStamp=null;updateRoute();};
        currentMap.addEventListener?.("gmp-steadychange",ready);host.append(googleMap);
        loaded=true;credit.textContent="";draw();status.textContent=t("Export u Google není povolen.","Google export is disabled.");return;
      }
      const lib=await libre();if(disposed||token!==generation)return;
      map=new lib.Map({container:host,style:source.type==="vector"?"https://tiles.openfreemap.org/styles/liberty":rasterSource(source),center:p.slice(0,2),zoom:+zoom.value,pitch:+tilt.value,canvasContextAttributes:{preserveDrawingBuffer:true,antialias:quality.value==="high"},pixelRatio:quality.value==="low"?1:Math.min(devicePixelRatio||1,2),attributionControl:true});
      map.addControl(new lib.NavigationControl(),"top-right");
      map.on("error",event=>{if(token===generation){const msg=String(event.error?.message||"Map error");status.textContent=msg;if(preparing||recording)exportMapError=t("Chyba mapy při exportu: ","Map error during export: ")+msg;}});
      map.on("dragstart",()=>{follow.checked=false;sceneOverview=false;save();updateGoogleMarks();});
      map.on("render",()=>{if(loaded&&showHighlights.checked&&!disposed)drawOverlay(overlay.getContext("2d"),overlay.width,overlay.height);});
      map.on("load",()=>{if(token!==generation||disposed)return;
        map.addSource("terrain",{type:"raster-dem",tiles:[terrainURL],encoding:"terrarium",tileSize:256,maxzoom:15,attribution:terrainCredit});map.setTerrain({source:"terrain",exaggeration:1});
        map.addSource("route",{type:"geojson",data:geoLines(reveal.checked?[]:fullLines)});
        map.addLayer({id:"ws-route",type:"line",source:"route",paint:{"line-color":"#04bff1","line-width":5}});
        map.addSource("position",{type:"geojson",data:{type:"FeatureCollection",features:[]}});map.addLayer({id:"ws-position",type:"circle",source:"position",paint:{"circle-radius":7,"circle-color":"#ff8b23","circle-stroke-color":"#fff","circle-stroke-width":2}});
        loaded=true;routeStamp=null;credit.textContent=terrainCredit;status.textContent="";video.disabled=!source.use_to_export||!videoMimeCandidates(window.MediaRecorder,format.value).length;draw();
      });
    }catch(e){status.textContent=String(e.message||e);loaded=false;}
  };
  const exporter=el(root,"div");exporter.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center";
  const video=el(exporter,"button",t("Export videa","Export video"));video.disabled=true;
  const format=el(exporter,"select");format.setAttribute("aria-label",t("Formát videa","Video format"));
  for(const [v,label] of [["auto",t("Auto (MP4 / WebM)","Auto (MP4 / WebM)")],["mp4","MP4"],["webm","WebM"]]){
    const option=el(format,"option",label);option.value=v;option.disabled=!videoMimeCandidates(window.MediaRecorder,v).length;
  }
  format.value="auto";
  format.onchange=()=>{video.disabled=!map||!loaded||!sources[+selector.value].use_to_export||!videoMimeCandidates(window.MediaRecorder,format.value).length;};
  const size=el(exporter,"select");for(const v of [720,1080])el(size,"option",v+"p").value=String(v);
  const portrait=field(exporter,t("Na výšku","Portrait"),"checkbox",false);
  const fps=el(exporter,"select");for(const v of [25,30])el(fps,"option",v+" FPS").value=String(v);
  const from=field(exporter,t("Od (s)","From (s)"),"number",0),to=field(exporter,t("Do (s)","To (s)"),"number",duration);from.min=0;to.max=duration;
  const kml=el(exporter,"button",t("Earth Studio · KML","Earth Studio · KML"));
  kml.title=t("Vlastní GPS trasa a vybrané značky celé jízdy, bez mapy a Mini","Own GPS route and selected markers for the entire ride, without map or Mini");
  kml.disabled=!points.length;
  const studio=el(exporter,"a",t("Otevřít Earth Studio","Open Earth Studio"));studio.href="https://earth.google.com/studio/";studio.target="_blank";studio.rel="noopener noreferrer";
  const studioNote=el(root,"small",t("KML: celá vlastní GPS trasa, start/cíl a vybrané značky s hodnotami; časy v popisech. Bez časové animace, kamery, Mini, původního vzhledu značek a mapových snímků. Průlet nastavíš ručně v Earth Studio.","KML: entire own GPS route, start/finish and selected markers with values; timestamps in descriptions. No timed animation, camera, Mini, original marker styling or map imagery. Set up the flyover manually in Earth Studio."));
  kml.onclick=()=>{try{
    const selected=marks.filter(m=>m.key!=="@start"&&m.key!=="@finish").map(m=>{const v=badgeValue(m);return {coord:m.coord,time:m.time,description:m.description,label:markName(m.key)+(v?" · "+[v.number,v.unit].filter(Boolean).join(" "):"")};});
    const xml=earthStudioKml(segments,rideExportStem(start),[t("Start","Start"),t("Cíl","Finish")],selected,start);if(!xml)return;
    const filename=nextExportName(start,"ES","kml");downloadResult(new Blob([xml],{type:"application/vnd.google-earth.kml+xml"}),filename,t("KML vytvořeno: ","KML created: "));
  }catch(e){status.textContent=t("KML nelze vytvořit: ","Cannot create KML: ")+String(e.message||e);}};
  let preparing=false,lockedControls=null;
  function lockExportControls(lock){
    if(lock&&!lockedControls){
      const fields=[selector,quality,slider,format,rate,play,camera,follow,preset,tilt,zoom,size,portrait,fps,from,to,reveal,finishOverview,showHighlights,showMini];
      lockedControls=fields.map(n=>[n,n.disabled]);fields.forEach(n=>n.disabled=true);
    }else if(!lock&&lockedControls){for(const [n,was] of lockedControls)n.disabled=was;lockedControls=null;}
  }
  function finishRecord(){
    if(!recording)return;const r=recording;recording=null;playing=false;
    play.textContent=t("Přehrát","Play");if(r.recorder.state!=="inactive")r.recorder.stop();
    video.textContent=t("Export videa","Export video");lockExportControls(false);
  }
  video.onclick=async()=>{if(preparing)return;if(recording){finishRecord();return;}if(!map||!loaded||sources[+selector.value].type==="google"||!sources[+selector.value].use_to_export)return;
    const a=+from.value,b=+to.value;if(!(a>=0&&b>a&&b<=duration)){status.textContent=t("Neplatný časový rozsah.","Invalid range.");return;}
    let c,stream,record;exportMapError=null;
    // Nejdříve skutečně zobraz startovní scénu; stahování dlaždic řídí výhradně MapLibre.
    if(map.areTilesLoaded){
      preparing=true;video.disabled=true;lockExportControls(true);const original=map,token=generation;
      try{
        playing=false;play.textContent=t("Přehrát","Play");at=a;routeStamp=null;resetCamera();draw();original.redraw();
        status.textContent=t("Čekám na mapu…","Waiting for map…");
        const deadline=performance.now()+8000;
        while(!original.areTilesLoaded()&&performance.now()<deadline&&!disposed&&token===generation&&!exportMapError)
          await new Promise(resolve=>setTimeout(resolve,100));
        if(disposed||token!==generation)return;
        if(exportMapError)throw Error(exportMapError);
        if(!original.areTilesLoaded()){status.textContent=t("Mapa není načtená. Zkus export znovu po načtení.","Map not loaded. Retry export when ready.");return;}
      }catch(e){status.textContent=t("Mapa není připravena: ","Map not ready: ")+String(e.message||e);return;}finally{preparing=false;lockExportControls(false);if(!disposed&&token===generation)video.disabled=false;}
    }
    try{
      // Logo se načítá pouze na explicitní žádost o export; bez CORS export skončí,
      // nikdy nevytváříme video s chybějící povinnou atribucí.
      let logos=[];const raw=String(sources[+selector.value]?.attribution||"");
      if(/<img\b/i.test(raw)){
        const token=generation;preparing=true;lockExportControls(true);
        try{
          const holder=document.createElement("div");holder.innerHTML=mapAttribution(raw);
          logos=await Promise.all([...holder.querySelectorAll("img")].map(img=>loadImage(img.src)));
          if(!logos.length||logos.some(img=>!img.width||!img.height))throw Error("Invalid attribution logo");
          if(disposed||token!==generation)return;
        }finally{preparing=false;lockExportControls(false);}
      }
      c=document.createElement("canvas");const layer=document.createElement("canvas");const h=+size.value,w=Math.round(h*16/9);c.width=layer.width=portrait.checked?h:w;c.height=layer.height=portrait.checked?w:h;
      c.style.cssText="position:fixed;left:-10000px;top:0;width:320px;height:auto;pointer-events:none";document.body.append(c);
      stream=c.captureStream(+fps.value);
      record={canvas:c,layer,stream,logos,from:a,end:b,fps:+fps.value,mode:rate.value,rate:playbackRate(rate.value,b-a)};
      if(!map.areTilesLoaded){at=a;routeStamp=null;resetCamera();draw();}map.redraw();paintRecording(record);
      const {recorder,mime}=startVideoRecorder(window.MediaRecorder,stream,format.value,{prepare:(candidate,requestedMime)=>{
        const chunks=[];let failed=false;
        candidate.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
        candidate.onstop=()=>{for(const tr of stream.getTracks())tr.stop();c.remove();if(failed||record.discard)return;
          const actual=chunks.find(x=>x.type)?.type||candidate.mimeType||requestedMime,ext=videoExtension(actual);
          const blob=new Blob(chunks,{type:actual});if(!blob.size||!ext){status.textContent=t("Export nevytvořil video (zkus jiný prohlížeč).","No video was encoded (try another browser).");return;}
          const filename=nextExportName(start,"3D",ext);downloadResult(blob,filename,t("Video vytvořeno: ","Video created: "));};
        candidate.onerror=e=>{failed=true;status.textContent=t("Chyba exportu: ","Export error: ")+String(e.error||"Video error");if(recording?.recorder===candidate)finishRecord();else{for(const tr of stream.getTracks())tr.stop();c.remove();}};
      }});
      record.recorder=recorder;recording=record;playing=true;last=performance.now();play.textContent=t("Pauza","Pause");video.textContent=t("Dokončit export","Finish export");lockExportControls(true);status.textContent=t("Nahrávám v čase přehrávání… ","Recording at playback speed… ")+(videoExtension(recorder.mimeType||mime)||"").toUpperCase();
    }catch(e){lockExportControls(false);stream?.getTracks().forEach(tr=>tr.stop());c?.remove();status.textContent=t("Export videa není dostupný: ","Video export unavailable: ")+String(e.message||e);}

  };
  play.onclick=()=>{playing=!playing;if(playing&&at>=duration){at=0;resetCamera();}last=performance.now();play.textContent=playing?t("Pauza","Pause"):t("Přehrát","Play");if(!playing)draw();};
  slider.oninput=()=>{playing=false;routeStamp=null;resetCamera();at=+slider.value;play.textContent=t("Přehrát","Play");draw();};
  selector.onchange=load;quality.onchange=load;
  camera.onchange=()=>{follow.checked=true;resetCamera();save();draw();};
  preset.onclick=()=>{camera.value="film";follow.checked=true;reveal.checked=true;finishOverview.checked=true;showHighlights.checked=true;tilt.value=55;zoom.value=13;routeStamp=null;resetCamera();save();draw();};
  for(const x of [follow,tilt,zoom,rate,showMini,reveal,finishOverview,showHighlights])x.onchange=()=>{routeStamp=null;resetCamera();save();draw();};
  const observer=new ResizeObserver(()=>{map?.resize();draw();});observer.observe(stage);
  updateMini();frame=requestAnimationFrame(tick);load();
  return ()=>{if(disposed)return;disposed=true;generation++;if(recording)finishRecord();cancelAnimationFrame(frame);observer.disconnect();map?.remove();root.remove();};
}
