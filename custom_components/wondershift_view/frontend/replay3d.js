/** Samostatný WebGL přehrávač. Knihovny se načítají pouze při otevření. */
import {mapSources} from "./view-settings.js?v=0.1.48";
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
    return window.google.maps.importLibrary("maps3d");
  })().catch(e=>{googlePromise=null;throw e;});}
  return googlePromise;
}
export function timePosition(points,t){
  if(!points.length)return null;
  let lo=0,hi=points.length;
  while(lo<hi){const m=(lo+hi)>>1;if(points[m][0]<=t)lo=m+1;else hi=m;}
  const a=points[Math.max(0,lo-1)], b=points[Math.min(points.length-1,lo)];
  if(t<a[0]||t>b[0])return Math.min(Math.abs(t-a[0]),Math.abs(t-b[0]))<=2?(Math.abs(t-a[0])<Math.abs(t-b[0])?a:b).slice(1):null;
  if(b[0]-a[0]>120)return (t===a[0]?a:t===b[0]?b:null)?.slice(1)||null;
  const f=b[0]>a[0]?(t-a[0])/(b[0]-a[0]):0;
  let delta=b[1]-a[1];if(delta>180)delta-=360;if(delta<-180)delta+=360;
  const lon=((a[1]+delta*f+540)%360)-180,lat=a[2]+(b[2]-a[2])*f;
  const heading=(Math.atan2(delta*Math.cos(lat*Math.PI/180),b[2]-a[2])*180/Math.PI+360)%360;
  return [lon,lat,heading];
}
function sample(series,t){
  if(!series?.length)return null;let lo=0,hi=series.length;
  while(lo<hi){const m=(lo+hi)>>1;if(series[m][0]<=t)lo=m+1;else hi=m;}
  const a=series[Math.max(0,lo-1)],b=series[Math.min(series.length-1,lo)];
  const p=Math.abs(t-a[0])<=Math.abs(t-b[0])?a:b;
  return Math.abs(t-p[0])<=Math.max(3,Math.min(60,(b[0]-a[0])/2))?p[1]:null;
}
function rasterSource(s){
  let url=s.url;
  if(s.type==="wms"){
    const u=new URL(url);
    for(const [k,v] of Object.entries({SERVICE:"WMS",REQUEST:"GetMap",VERSION:"1.1.1",LAYERS:s.layers,STYLES:"",SRS:"EPSG:3857",BBOX:"WS_BBOX",WIDTH:"256",HEIGHT:"256",FORMAT:"image/png",TRANSPARENT:"false"}))u.searchParams.set(k,v);
    url=u.href.replace("WS_BBOX","{bbox-epsg-3857}");
  }
  return {version:8,sources:{base:{type:"raster",tiles:[url],tileSize:256,attribution:String(s.attribution||"").replace(/<[^>]*>/g,"")}},layers:[{id:"base",type:"raster",source:"base"}]};
}
export async function openReplay(parent,{summary,samples,tracks,series,meta,settings,config,t,close}){
  let pref={};try{pref=JSON.parse(localStorage.getItem(preference)||"{}");}catch{}
  const root=el(parent,"section");root.style.cssText="position:fixed;inset:0;z-index:10000;background:var(--card-background-color,#141a22);display:flex;flex-direction:column;overflow:auto;padding:8px;box-sizing:border-box;color:var(--primary-text-color,#fff)";
  const bar=el(root,"div");bar.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center";
  const title=el(bar,"strong","WonderShift · 3D Replay");
  const exit=el(bar,"button",t("Zavřít","Close"));exit.onclick=close;
  const styleLink=el(root,"link");styleLink.rel="stylesheet";styleLink.href="/wondershift-view/maplibre-gl.css?v=5.6.1";
  const sources=[{name:"OpenFreeMap",type:"vector",use_to_export:true,attribution:baseCredit},...mapSources(config?.map_card,settings)];
  const selector=el(bar,"select");sources.forEach((s,i)=>el(selector,"option",s.name).value=String(i));
  selector.value=String(Math.max(0,sources.findIndex(s=>s.name===pref.source)));
  const field=(p,label,type,initial)=>{const wrap=el(p,"label",label+" ");const n=el(wrap,"input");n.type=type;if(type==="checkbox")n.checked=initial;else n.value=initial;return n;};
  const follow=field(bar,t("Sledovat","Follow"),"checkbox",pref.follow!==false);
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
  const points=samples.filter(p=>Number.isFinite(Date.parse(p[2]))).map(p=>[(Date.parse(p[2])-start)/1000,p[0],p[1]]).sort((a,b)=>a[0]-b[0]);
  const slider=el(controls,"input");slider.type="range";slider.min=0;slider.max=duration;slider.step=.1;slider.value=0;slider.style.flex="1";
  const clock=el(controls,"span");const rate=el(controls,"select");
  for(const n of [.25,.5,1,2,5,10,30,60])el(rate,"option",n+"×").value=String(n);rate.value=String(pref.rate||10);
  const status=el(root,"div");status.setAttribute("role","status");
  const miniPanel=el(root,"details");el(miniPanel,"summary",t("Mini – vzhled a parametry","Mini – layout and parameters"));
  const keys=Object.keys(series).filter(k=>k!=="elevation"&&series[k]?.length&&typeof series[k][0]?.[1]==="number");
  const names=k=>meta[k]?.label||({speed_auto:t("Rychlost","Speed"),can:"CAN",gps:"GPS",height:t("Výška","Height"),rpm:"RPM"}[k]||k);
  const unit=k=>meta[k]?.unit||({speed_auto:"km/h",can:"km/h",gps:"km/h",height:"m",rpm:"rpm"}[k]||"");
  let mini=Array.isArray(pref.mini)?pref.mini.slice(0,8):["speed_auto","rpm","height"].filter(k=>keys.includes(k)).map((k,i)=>({key:k,type:"number",x:2+i*25,y:4,size:23,opacity:80,max: k==="rpm"?10000:200}));
  const showMini=field(controls,"Mini","checkbox",pref.showMini!==false);
  const save=()=>localStorage.setItem(preference,JSON.stringify({source:sources[Number(selector.value)]?.name,follow:follow.checked,tilt:+tilt.value,zoom:+zoom.value,quality:quality.value,rate:+rate.value,mini,showMini:showMini.checked}));
  const numberFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
  let map=null,googleMap=null,loaded=false,disposed=false,at=0,playing=false,frame=0,last=0,previousHeading=0,recording=null,generation=0;
  const updateMini=()=>{
    miniPanel.querySelectorAll(".ws-minirow").forEach(n=>n.remove());
    mini.forEach((m,index)=>{
      const row=el(miniPanel,"div");row.className="ws-minirow";row.style.cssText="display:flex;gap:6px;flex-wrap:wrap";
      const key=el(row,"select");for(const k of keys)el(key,"option",names(k)).value=k;key.value=m.key;
      if(key.selectedIndex<0)key.value=keys[0]||"";
      key.onchange=()=>{m.key=key.value;save();draw();};
      const mode=el(row,"select");for(const [v,l] of [["number",t("Číslo","Number")],["gauge",t("Budík","Gauge")],["bar",t("Sloupec","Bar")],["graph",t("Graf","Graph")]])el(mode,"option",l).value=v;mode.value=m.type;mode.onchange=()=>{m.type=mode.value;save();draw();};
      for(const [k,label,min,max] of [["x","X %",0,95],["y","Y %",0,90],["size",t("Velikost %","Size %"),8,60],["opacity",t("Krytí %","Opacity %"),0,100],["max","Max",1,100000]]){
        const inp=field(row,label,"number",m[k]);inp.min=min;inp.max=max;inp.style.width="5em";inp.onchange=()=>{m[k]=Math.max(min,Math.min(max,Number(inp.value)||min));save();draw();};
      }
      el(row,"button","×").onclick=()=>{mini.splice(index,1);save();updateMini();draw();};
    });
    let add=miniPanel.querySelector("button.ws-add");
    if(!add){add=el(miniPanel,"button",t("Přidat Mini","Add Mini"));add.className="ws-add";}
    add.disabled=mini.length>=8||!keys.length;add.onclick=()=>{mini.push({key:keys[0],type:"number",x:5,y:65,size:23,opacity:80,max:200});save();updateMini();draw();};
    miniPanel.append(add);
  };
  function drawOverlay(ctx,w,h,credits=false){
    ctx.clearRect(0,0,w,h);
    if(showMini.checked)for(const m of mini){
      const size=w*m.size/100,x=Math.min(w-size,w*m.x/100),height=Math.max(42,size*.58),y=Math.min(h-height,h*m.y/100),v=sample(series[m.key],at);
      ctx.fillStyle="rgba(15,27,34,"+m.opacity/100+")";ctx.fillRect(x,y,size,height);
      ctx.textAlign="center";ctx.font=Math.max(10,size*.09)+"px sans-serif";ctx.fillStyle="#e0eef4";ctx.fillText(names(m.key).slice(0,42),x+size/2,y+size*.12,size*.94);
      ctx.fillStyle="#82d8f4";ctx.strokeStyle="#82d8f4";ctx.lineWidth=Math.max(2,size*.025);
      const f=v==null?0:Math.min(1,Math.max(0,v/(m.max||1)));
      if(m.type==="bar"){ctx.fillStyle="#294454";ctx.fillRect(x+size*.08,y+height*.35,size*.84,height*.18);ctx.fillStyle="#82d8f4";ctx.fillRect(x+size*.08,y+height*.35,size*.84*f,height*.18);}
      if(m.type==="gauge"){ctx.beginPath();ctx.arc(x+size/2,y+height*.73,size*.31,Math.PI,2*Math.PI);ctx.strokeStyle="#294454";ctx.stroke();ctx.beginPath();ctx.arc(x+size/2,y+height*.73,size*.31,Math.PI,Math.PI*(1+f));ctx.strokeStyle="#82d8f4";ctx.stroke();}
      if(m.type==="graph"){const all=series[m.key]||[];let lo=0,hi=all.length;while(lo<hi){const mid=(lo+hi)>>1;if(all[mid][0]<at-60)lo=mid+1;else hi=mid;}const dat=[];for(let i=lo;i<all.length&&all[i][0]<=at;i++)dat.push(all[i]);ctx.beginPath();dat.forEach(([tt,vv],i)=>{const xx=x+size*.06+(tt-at+60)/60*size*.88,yy=y+height*.61-Math.max(0,Math.min(1,vv/m.max))*height*.31;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy);});ctx.stroke();}
      ctx.fillStyle="#82d8f4";ctx.font="bold "+Math.max(12,size*(m.type==="number"?.24:.12))+"px sans-serif";
      ctx.fillText(v==null?"—":numberFormat.format(v)+" "+unit(m.key),x+size/2,y+height*(m.type==="number"?.72:.90),size*.92);
    }
    const p=timePosition(points,at);if(!p){ctx.fillStyle="#000b";ctx.fillRect(0,h/2-18,w,36);ctx.textAlign="center";ctx.font="16px sans-serif";ctx.fillStyle="white";ctx.fillText(t("Bez platné polohy","No valid position"),w/2,h/2+5);}
    if(credits){ctx.textAlign="left";ctx.font=Math.max(10,w*.01)+"px sans-serif";ctx.fillStyle="#000c";ctx.fillRect(0,h-40,w,40);ctx.fillStyle="white";ctx.fillText(String(sources[+selector.value]?.attribution||baseCredit).replace(/<[^>]*>/g,""),6,h-24,w-12);ctx.fillText(terrainCredit,6,h-8,w-12);}
  }
  function draw(){
    if(disposed)return;slider.value=String(at);clock.textContent=new Date(start+at*1000).toLocaleTimeString();
    const p=timePosition(points,at);
    if(p){const [lon,lat,bearing]=p;if(Number.isFinite(bearing))previousHeading=bearing;
      if(map&&loaded){const marker=map.getSource("position");marker?.setData({type:"Feature",geometry:{type:"Point",coordinates:[lon,lat]},properties:{}});if(follow.checked)map.jumpTo({center:[lon,lat],bearing:previousHeading,pitch:+tilt.value,zoom:+zoom.value});}
      if(googleMap&&follow.checked){googleMap.center={lat,lng:lon};googleMap.heading=previousHeading;googleMap.tilt=+tilt.value;googleMap.range=40000000/2**(+zoom.value);}
    }else if(map&&loaded)map.getSource("position")?.setData({type:"FeatureCollection",features:[]});
    const w=stage.clientWidth||1,h=stage.clientHeight||1,dpr=quality.value==="high"?Math.min(devicePixelRatio||1,2):1;
    if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr);}
    drawOverlay(overlay.getContext("2d"),overlay.width,overlay.height);
  }
  function paintRecording(r){
    const c=r.canvas,ctx=c.getContext("2d"),src=map.getCanvas();
    const scale=Math.max(c.width/src.width,c.height/src.height),sw=c.width/scale,sh=c.height/scale;
    ctx.drawImage(src,(src.width-sw)/2,(src.height-sh)/2,sw,sh,0,0,c.width,c.height);
    drawOverlay(r.layer.getContext("2d"),c.width,c.height,true);ctx.drawImage(r.layer,0,0);
    r.stream.getVideoTracks()[0]?.requestFrame?.();
  }
  function tick(now){
    if(disposed)return;
    const wasPlaying=playing;
    if(playing){at=Math.min(recording?.end??duration,at+Math.min(1,(now-last)/1000)*Number(rate.value));if(at>=duration){playing=false;play.textContent=t("Přehrát","Play");}}
    last=now;if(wasPlaying)draw();
    if(recording&&map&&loaded){try{paintRecording(recording);if(at>=recording.end)finishRecord();}catch(e){status.textContent=e.message;finishRecord();}}
    frame=requestAnimationFrame(tick);
  }
  const load=async()=>{const token=++generation;loaded=false;map?.remove();map=null;googleMap=null;host.replaceChildren();video.disabled=true;const source=sources[+selector.value];credit.textContent="";status.textContent=t("Načítám mapu…","Loading map…");save();
    try{
      const p=timePosition(points,at)||points[0]?.slice(1);if(!p)throw Error(t("Chybí časovaná poloha","No timed position"));
      if(source.type==="google"){
        const api=await google(source.api_key);if(disposed||token!==generation)return;
        googleMap=new api.Map3DElement({center:{lat:p[1],lng:p[0]},range:40000000/2**(+zoom.value),tilt:+tilt.value,mode:"HYBRID"});googleMap.style.cssText="width:100%;height:100%";host.append(googleMap);
        for(const track of tracks){const line=new api.Polyline3DElement({coordinates:track.points.map(([lng,lat])=>({lat,lng})),strokeColor:"#00c9ff",strokeWidth:5,altitudeMode:"CLAMP_TO_GROUND"});googleMap.append(line);}
        loaded=true;credit.textContent="";draw();status.textContent=t("Export u Google není povolen.","Google export is disabled.");return;
      }
      const lib=await libre();if(disposed||token!==generation)return;
      map=new lib.Map({container:host,style:source.type==="vector"?"https://tiles.openfreemap.org/styles/liberty":rasterSource(source),center:p.slice(0,2),zoom:+zoom.value,pitch:+tilt.value,canvasContextAttributes:{preserveDrawingBuffer:true,antialias:quality.value==="high"},pixelRatio:quality.value==="low"?1:Math.min(devicePixelRatio||1,2),attributionControl:true});
      map.addControl(new lib.NavigationControl(),"top-right");
      map.on("error",event=>{if(token===generation)status.textContent=String(event.error?.message||"Map error");});
      map.on("dragstart",()=>{follow.checked=false;save();});
      map.on("load",()=>{if(token!==generation||disposed)return;
        map.addSource("terrain",{type:"raster-dem",tiles:[terrainURL],encoding:"terrarium",tileSize:256,maxzoom:15,attribution:terrainCredit});map.setTerrain({source:"terrain",exaggeration:1});
        map.addSource("route",{type:"geojson",data:{type:"FeatureCollection",features:tracks.filter(x=>x.points.length>1).map(x=>({type:"Feature",properties:{},geometry:{type:"LineString",coordinates:x.points}}))}});
        map.addLayer({id:"ws-route",type:"line",source:"route",paint:{"line-color":"#04bff1","line-width":5}});
        map.addSource("position",{type:"geojson",data:{type:"FeatureCollection",features:[]}});map.addLayer({id:"ws-position",type:"circle",source:"position",paint:{"circle-radius":7,"circle-color":"#ff8b23","circle-stroke-color":"#fff","circle-stroke-width":2}});
        loaded=true;credit.textContent=terrainCredit;status.textContent="";video.disabled=!source.use_to_export||!window.MediaRecorder;draw();
      });
    }catch(e){status.textContent=String(e.message||e);loaded=false;}
  };
  const exporter=el(root,"div");exporter.style.cssText="display:flex;gap:6px;flex-wrap:wrap;align-items:center";
  const video=el(exporter,"button",t("Export videa","Export video"));video.disabled=true;
  const size=el(exporter,"select");for(const v of [720,1080])el(size,"option",v+"p").value=String(v);
  const portrait=field(exporter,t("Na výšku","Portrait"),"checkbox",false);
  const fps=el(exporter,"select");for(const v of [25,30])el(fps,"option",v+" FPS").value=String(v);
  const from=field(exporter,t("Od (s)","From (s)"),"number",0),to=field(exporter,t("Do (s)","To (s)"),"number",duration);from.min=0;to.max=duration;
  function finishRecord(){if(!recording)return;const r=recording;recording=null;playing=false;play.textContent=t("Přehrát","Play");if(r.recorder.state!=="inactive")r.recorder.stop();video.textContent=t("Export videa","Export video");selector.disabled=false;quality.disabled=false;slider.disabled=false;}
  video.onclick=()=>{if(recording){finishRecord();return;}if(!map||!loaded||!sources[+selector.value].use_to_export)return;
    const a=+from.value,b=+to.value;if(!(a>=0&&b>a&&b<=duration)){status.textContent=t("Neplatný časový rozsah.","Invalid range.");return;}
    try{const c=document.createElement("canvas"),layer=document.createElement("canvas");const h=+size.value,w=Math.round(h*16/9);c.width=layer.width=portrait.checked?h:w;c.height=layer.height=portrait.checked?w:h;
      c.style.cssText="position:fixed;left:-10000px;top:0;width:320px;height:auto;pointer-events:none";document.body.append(c);
      const stream=c.captureStream(+fps.value);const mime=["video/webm;codecs=vp8","video/webm;codecs=vp9","video/webm"].find(m=>MediaRecorder.isTypeSupported(m));if(!mime)throw Error("WebM unavailable");
      const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000}),chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onstop=()=>{for(const tr of stream.getTracks())tr.stop();c.remove();const blob=new Blob(chunks,{type:mime});if(!blob.size){status.textContent=t("Export nevytvořil video (zkus jiný prohlížeč).","No video was encoded (try another browser).");return;}const url=URL.createObjectURL(blob),link=document.createElement("a");link.href=url;link.download="WonderShift-3D-Replay.webm";link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status.textContent=t("Video vytvořeno","Video created");};
      recorder.onerror=e=>{status.textContent=String(e.error||"Video error");finishRecord();};
      recording={canvas:c,layer,recorder,stream,end:b};at=a;draw();paintRecording(recording);recorder.start(250);playing=true;last=performance.now();play.textContent=t("Pauza","Pause");video.textContent=t("Dokončit export","Finish export");selector.disabled=true;quality.disabled=true;slider.disabled=true;status.textContent=t("Nahrávám v čase přehrávání…","Recording at playback speed…");
    }catch(e){status.textContent=String(e.message||e);}
  };
  play.onclick=()=>{playing=!playing;if(playing&&at>=duration)at=0;last=performance.now();play.textContent=playing?t("Pauza","Pause"):t("Přehrát","Play");};
  slider.oninput=()=>{playing=false;at=+slider.value;play.textContent=t("Přehrát","Play");draw();};
  selector.onchange=load;quality.onchange=load;for(const x of [follow,tilt,zoom,rate,showMini])x.onchange=()=>{save();draw();};
  const observer=new ResizeObserver(()=>{map?.resize();draw();});observer.observe(stage);
  updateMini();frame=requestAnimationFrame(tick);load();
  return ()=>{if(disposed)return;disposed=true;generation++;if(recording)finishRecord();cancelAnimationFrame(frame);observer.disconnect();map?.remove();root.remove();};
}
