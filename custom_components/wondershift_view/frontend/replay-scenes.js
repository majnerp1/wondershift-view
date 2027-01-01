import {choiceKey,choiceEdge} from "./extreme-markers.js?v=0.2.11";
/** Čisté výpočty 3D scén: žádné závislosti na mapovém enginu nebo DOM. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=v=>((v+180)%360+360)%360-180;
const smooth=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
const mix=(a,b,f)=>a+(b-a)*f;
const angleMix=(a,b,f)=>wrap(a+wrap(b-a)*f);

// Časovaná trasa: nepřemosťujeme segmenty ani mezery delší než 120 sekund.
export function timedRoute(samples,start){
  const valid=samples.filter(p=>p[2]&&Number.isFinite(Date.parse(p[2]))&&Number.isFinite(p[0])&&Number.isFinite(p[1]))
    .map(p=>[(Date.parse(p[2])-start)/1000,p[0],p[1],p[6]?.slice(0,2).join(":")??null])
    .sort((a,b)=>a[0]-b[0]);
  const segments=[];
  for(const p of valid){
    const line=segments.at(-1),prev=line?.at(-1);
    if(!prev||p[0]-prev[0]>120||(p[3]!=null&&prev[3]!=null&&p[3]!==prev[3]))segments.push([p]);
    else line.push(p);
  }
  return segments;
}
export function partialRoute(segments,at){
  const result=[];
  for(const segment of segments){
    if(segment[0][0]>at)break;
    let lo=0,hi=segment.length;
    while(lo<hi){const m=(lo+hi)>>1;if(segment[m][0]<=at)lo=m+1;else hi=m;}
    const coords=segment.slice(0,lo).map(p=>p.slice(1,3));
    const a=segment[lo-1],b=segment[lo];
    if(a&&b&&b[0]>a[0]&&at>a[0]){
      const f=(at-a[0])/(b[0]-a[0]);
      coords.push([angleMix(a[1],b[1],f),mix(a[2],b[2],f)]);
    }
    if(coords.length>1)result.push(coords);
  }
  return result;
}
// Poloha musí existovat v čase extrému; lacuna GPS nemá vymyšlenou značku.
export function highlights(series,segments,keys){
  const result=[];
  const pointAt=t=>{
    let lo=0,hi=segments.length;
    while(lo<hi){const m=(lo+hi)>>1;if(segments[m][0][0]<=t)lo=m+1;else hi=m;}
    const s=segments[lo-1];if(!s||t>s.at(-1)[0])return null;
    let a=0,b=s.length;
    while(a<b){const m=(a+b)>>1;if(s[m][0]<=t)a=m+1;else b=m;}
    const p=s[a-1],q=s[a];
    if(!q||p[0]===t)return p.slice(1,3);
    const f=(t-p[0])/(q[0]-p[0]);return [angleMix(p[1],q[1],f),mix(p[2],q[2],f)];
  };
  if(!segments.length)return result;
  for(const key of keys){
    if(key==="@start"||key==="@finish"){
      const p=key==="@start"?segments[0][0]:segments.at(-1).at(-1);
      result.push({key,time:p[0],coord:p.slice(1,3)});continue;
    }
    let peak;
    const field=choiceKey(key),edge=choiceEdge(key),abs=edge==="max"&&/lean/i.test(field);
    for(const entry of series[field]||[]){
      const [time,value]=entry;
      if(!Number.isFinite(time)||!Number.isFinite(value))continue;
      if(!peak||(edge==="min"?value<peak[1]:abs?Math.abs(value)>Math.abs(peak[1]):value>peak[1]))peak=entry;
    }
    if(peak){const coord=pointAt(peak[0]);if(coord)result.push({key,time:peak[0],value:peak[1],coord});}
  }
  return result;
}
export function visibleHighlights(items,at,rate,overview){
  return overview?items:items.filter(m=>Math.abs(m.time-at)<=Math.max(3,rate*2.5));
}
// Ohraničení s rozbalenou délkou, aby trasa přes datovou hranici nezabrala celou planetu.
export function routeBounds(segments){
  const first=segments[0]?.[0];if(!first)return null;
  let west=first[1],east=west,south=first[2],north=south,prev=west;
  for(const line of segments)for(const [,lon,lat] of line){
    const x=prev+wrap(lon-prev);prev=x;
    west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,lat);north=Math.max(north,lat);
  }
  return [[west,south],[east,north]];
}
export function filmCamera({at,duration,rate,position,heading,zoom,tilt,overview,finishOverview,cinematic=true}){
  const span=Math.min(duration*.25,Math.max(1,rate*5));
  const intro=cinematic&&span>0?1-smooth(at/span):0;
  const outro=finishOverview&&span>0?smooth((at-duration+span)/span):0;
  const f=Math.max(intro,outro);
  const bearing=cinematic?25+30*smooth(duration>0?at/duration:0):heading;
  return {center:[angleMix(position[0],overview.center[0],f),mix(position[1],overview.center[1],f)],
    bearing:angleMix(bearing,0,f),pitch:mix(tilt,35,f),zoom:mix(zoom,overview.zoom,f),overview:f>.80};
}

// Filmový režim drží klidnou šikmou perspektivu; sledování směru používá
// omezenou úhlovou rychlost a plynulý posun (nezávislé na FPS).
export function smoothCamera(previous,target,seconds){
  if(!previous||!Number.isFinite(seconds)||seconds<=0)return {...target};
  const dt=Math.min(.25,seconds),f=1-Math.exp(-dt/.32),turn=wrap(target.bearing-previous.bearing);
  return {...target,center:[angleMix(previous.center[0],target.center[0],f),mix(previous.center[1],target.center[1],f)],
    bearing:wrap(previous.bearing+clamp(turn*(1-Math.exp(-dt/1.1)),-38*dt,38*dt)),
    pitch:mix(previous.pitch,target.pitch,f),zoom:mix(previous.zoom,target.zoom,f)};
}
// Kamera potřebuje průběžnou výšku, ne skoky mezi nejbližšími vzorky.
// Přes delší mezery výšku nedopočítáváme.
export function cameraElevation(series,at){
  if(!series?.length)return null;
  let lo=0,hi=series.length;
  while(lo<hi){const m=(lo+hi)>>1;if(series[m][0]<=at)lo=m+1;else hi=m;}
  const a=series[lo-1],b=series[lo];
  if(a&&Number.isFinite(a[1])&&(!b||a[0]===at))return at-a[0]<=3?a[1]:null;
  if(a&&b&&b[0]-a[0]<=120&&Number.isFinite(a[1])&&Number.isFinite(b[1]))return mix(a[1],b[1],(at-a[0])/(b[0]-a[0]));
  if(b&&Number.isFinite(b[1])&&b[0]-at<=3)return b[1];
  return null;
}

/** Přepočet rychlosti pro konkrétní časový rozsah. Čas telemetrie zůstává původní. */
export function playbackRate(value,duration){
  const v=String(value);
  if(v.startsWith("duration:")||v.startsWith("linear:")){
    const seconds=Number(v.split(":")[1]);
    if(Number.isFinite(seconds)&&seconds>0&&Number.isFinite(duration)&&duration>0)return duration/seconds;
  }
  const n=Number(v);
  return Number.isFinite(n)&&n>0?n:1;
}


// Kumulativní skutečná vzdálenost po časovaných GPS segmentech.
// Přes GPS výpadek nic nepřemosťujeme; zastávka nemá délku.
export function distanceTimeline(segments){
  const nodes=[];let total=0;
  for(const segment of segments){
    for(let i=0;i<segment.length;i++){
      const p=segment[i],a=segment[i-1];
      if(a&&p[0]>a[0]){
        const rad=Math.PI/180,dy=(p[2]-a[2])*rad,dx=wrap(p[1]-a[1])*rad;
        const h=Math.sin(dy/2)**2+Math.cos(a[2]*rad)*Math.cos(p[2]*rad)*Math.sin(dx/2)**2;
        const meters=12742000*Math.asin(Math.sqrt(clamp(h,0,1)));
        // 0.2.3: krátké posuny nezapočítávat, aby při zastávce průlet zbytečně nestál.
        // Přesný historický původ hranice 0,5 m není doložen.
        if(meters>=.5)total+=meters;
      }
      nodes.push([p[0],total]);
    }
  }
  const lookup=(key,value)=>{
    let lo=0,hi=nodes.length;
    while(lo<hi){const m=(lo+hi)>>1;if(nodes[m][key]<=value)lo=m+1;else hi=m;}
    return lo;
  };
  const atDistance=t=>{
    if(!nodes.length)return 0;
    const i=lookup(0,t),a=nodes[Math.max(0,i-1)],b=nodes[Math.min(nodes.length-1,i)];
    return b[0]>a[0]?mix(a[1],b[1],clamp((t-a[0])/(b[0]-a[0]),0,1)):a[1];
  };
  const atTime=d=>{
    if(!nodes.length)return 0;
    const i=lookup(1,d),a=nodes[Math.max(0,i-1)],b=nodes[Math.min(nodes.length-1,i)];
    return b[1]>a[1]?mix(a[0],b[0],clamp((d-a[1])/(b[1]-a[1]),0,1)):a[0];
  };
  return {atDistance,atTime,total};
}
export function advanceReplay(mode,timeline,at,elapsed,from,to){
  if(elapsed<=0)return at;
  if(String(mode).startsWith("linear:")&&timeline){
    const seconds=Number(String(mode).slice(7)),low=timeline.atDistance(from),high=timeline.atDistance(to);
    if(seconds>0&&high>low){
      const target=timeline.atDistance(at)+(high-low)*elapsed/seconds;
      if(target>=high-1e-8)return to;
      return clamp(timeline.atTime(target),at,to);
    }
  }
  return Math.min(to,at+elapsed*playbackRate(mode,to-from));
}
