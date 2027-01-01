/** Prezentační skupiny podle původního klíče, nikoli překladu názvu.
 * Nezasahuje do uložených identifikátorů ani zdroje údajů. */
export function parameterGroup(key){
  key=String(key).replace(/^@min:/,"").replace(/^(min|max)_param:/,"");
  if(["start","finish","@start","@finish"].includes(key))return "route";
  if(["abs","lap","note","@event:abs","@event:lap","@event:note"].includes(key))return "events";
  if(/^(min|max)_/.test(key)){
    key=key.replace(/^(min|max)_/,"");
    if(key==="speed_can")key="can";
    if(key==="speed_gps")key="gps";
  }
  if(/^(fit|gpx):/.test(key))return "external";
  if(/^(control|phone|app):/i.test(key)||/^(?:(?:moto|esp|state|dbc|gps):)?(?:app_|phone_|transfer_)/i.test(key))return "control";
  if(/^(esp|bridge):/.test(key))return "bridge";
  if(/^(gps:|gps$|height$|elevation$|speed_auto$)/.test(key))return "gps";
  if(/^state:/.test(key))return "events";
  if(/^dbc:/.test(key))return "dbc";
  if(/^moto:/.test(key)||["can","rpm","lean"].includes(key))return "moto";
  return "other";
}
const groups=[
  ["route","Trasa","Route"],["gps","GPS a trasa","GPS and route"],
  ["moto","Motocykl","Motorcycle"],["events","Stavy a události","States and events"],
  ["bridge","Bridge","Bridge"],["control","Control / telefon","Control / phone"],
  ["external","Externí záznam (FIT / GPX)","External record (FIT / GPX)"],
  ["dbc","DBC – další signály","DBC – additional signals"],["other","Ostatní","Other"]
];
export function groupedParameters(items,keyOf,t){
  const buckets=new Map();
  for(const item of items){const group=parameterGroup(keyOf(item));if(!buckets.has(group))buckets.set(group,[]);buckets.get(group).push(item);}
  return groups.filter(([id])=>buckets.has(id)).map(([id,cs,en])=>({id,label:t(cs,en),items:buckets.get(id)}));
}
/** Zvolit přirozený krok 1/2/2.5/5 × 10^n. Celé jednotky tam, kde to dává
 * smysl; malý rozsah má desetinné dílky. Vrchol dat se nikdy neořízne. */
export function niceAxis(low,high,{target=5,integer=false}={}){
  if(!Number.isFinite(low)||!Number.isFinite(high)||high<low)return {low:0,high:1,step:1,ticks:[0,1],digits:0};
  if(high===low){const margin=Math.max(Math.abs(low)*.1,integer?1:.1);low-=margin;high+=margin;}
  const raw=(high-low)/Math.max(1,target);
  const magnitude=10**Math.floor(Math.log10(raw));
  const step=Math.max(integer?1:0,([1,2,2.5,5,10].find(v=>v*magnitude>=raw*(1-1e-10)&&(!integer||v*magnitude<1||Number.isInteger(v*magnitude)))||10)*magnitude);
  const digits=Math.max(0,Math.min(12,-Math.floor(Math.log10(step))+ (Math.abs(step/10**Math.floor(Math.log10(step))-2.5)<1e-9?1:0)));
  const start=Math.floor(low/step+1e-10),end=Math.ceil(high/step-1e-10);
  const round=v=>Number(v.toPrecision(14));
  return {low:round(start*step),high:round(end*step),step,ticks:Array.from({length:Math.max(2,end-start+1)},(_,i)=>round((start+i)*step)),digits};
}


// Jeden zdroj pravdy: archive.py už rozhodl o distance_source (ODO/GPS).
// Graf pouze promítá původní čas do tohoto zdroje, neopakuje pravidla jeho výběru.
// GPS používá stávající osu Replay v metrech, bez změny jejího filtru 0,5 m.
// Chybí-li použitelná osa, zůstane čas; nepřepínáme svévolně na jiný zdroj.
export function chartDistance(summary,odo,gps){
  const duration=summary.duration_s;
  if(!Number.isFinite(duration)||duration<=0)return null;
  if(summary.distance_source==="GPS")return gps?.total>0?{...gps,source:"GPS"}:null;
  if(summary.distance_source!=="ODO")return null;
  const base=summary.odo_start_km,end=summary.odo_end_km;
  if(!Number.isFinite(base)||!Number.isFinite(end)||end<=base)return null;
  // Použijeme stejnou původní řadu ODO_KM, kterou archive.py již schválil.
  // Při chybějících okrajových vzorcích hodnotu podržíme, nikoli extrapolujeme.
  const rows=(odo||[]).filter(([t,d])=>Number.isFinite(t)&&Number.isFinite(d)&&d>=0&&t>=0&&t<=duration);
  if(rows.length<2||rows[0][1]!==base||rows.at(-1)[1]!==end||
     !rows.every(([t,d],i)=>!i||(t>=rows[i-1][0]&&d>=rows[i-1][1])))return null;
  const total=(end-base)*1000;
  // Binární hledání: shodná vzdálenost při zastávce / rozlišení ODO znamená
  // poslední čas stejné hodnoty; krajní body zůstávají začátek a konec jízdy.
  const interpolate=(key,value)=>{
    let lo=0,hi=rows.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid][key]<=value)lo=mid+1;else hi=mid;}
    const a=rows[Math.max(0,lo-1)],b=rows[Math.min(rows.length-1,lo)],other=1-key;
    return b[key]>a[key]?a[other]+(b[other]-a[other])*(value-a[key])/(b[key]-a[key]):a[other];
  };
  return {source:"ODO",total,atDistance:t=>t<=0?0:t>=duration?total:
    Math.max(0,Math.min(total,(interpolate(0,t)-base)*1000)),
    atTime:d=>d<=0?0:d>=total?duration:interpolate(1,d/1000+base)};
}

// Číselný viewBox a šířka plotu v uživatelských jednotkách SVG: Android
// WebView nemusí vyhodnotit CSS calc() na vnořeném SVG stejně jako prohlížeč.
// Jedna geometrie pro obrazovku, změnu orientace i export; bez měření každého vzorku.
export function layoutChart(svg,width){
  width=Math.max(1,Math.round(width)||320);
  const plot=svg.children[0],left=Number(plot.dataset.left),right=18;
  // V extrémně úzkém panelu zachovat nenulový plot a čitelné levé měřítko.
  const margin=Math.min(left,Math.max(0,width-right-1)),span=Math.max(1,width-margin-right);
  svg.dataset.chartWidth=String(width);
  svg.setAttribute("viewBox",`0 0 ${width} ${Number(svg.dataset.chartHeight)||190}`);
  plot.setAttribute("x",margin);plot.setAttribute("width",span);
  const xLabels=[];
  for(const node of Array.from(svg.children).slice(1)){
    if(node.dataset.axisY!==undefined)node.setAttribute("x",margin-5);
    if(node.dataset.axisX!==undefined){
      const frac=Number(node.dataset.axisX);
      const x=margin+frac*span;node.setAttribute("x",x);
      xLabels.push({node,frac,x,half:(node.textContent?.length||0)*3.3});
    }
  }
  // Na úzkém displeji vynechat kolidující vnitřní dílky, nikoli krajní
  // hodnoty. Odhad šířky odpovídá 11px fontu; při změně šířky se obnoví.
  let edge=margin+(xLabels[0]?.half||0)*2;
  const endEdge=margin+span-(xLabels.at(-1)?.half||0)*2;
  for(const {node,frac,x,half} of xLabels){
    const show=frac===0||frac>=1-1e-9||(x-half>edge+3&&x+half<endEdge-3);
    node.setAttribute("visibility",show?"visible":"hidden");
    if(show&&frac>0&&frac<1)edge=x+half;
  }

  // Rozvržení kurzoru se obnoví při změně šířky i v exportním klonu.
  positionChartCursor(svg);
}

/** Povolené barvy (modrá = původní #0277bd). Neznámá preference bezpečně
 * vrátí původní barvu; žádná změna archivních dat ani při obnově z úložiště. */
export const routeColors=[["#0277bd","Modrá","Blue"],["#c62828","Červená","Red"],["#15803d","Zelená","Green"]];
export function routeColor(value){
  return routeColors.some(([color])=>color===value)?value:routeColors[0][0];
}

/** Poloha popisku v číselných SVG jednotkách nad plotem. Odhad šířky
 * 11px písma bez měření DOM v každém kroku; okraje omezují i krajní body.
 * Volání bez nového vzorku pouze přepočte geometrii (resize/export). */
export function positionChartCursor(svg,fraction,content){
  const pill=Array.from(svg.children).find(node=>node.dataset.cursorLabel!==undefined);
  if(!pill)return;
  const [rect,label]=pill.children;
  if(content!==undefined){
    pill.dataset.fraction=String(fraction);label.textContent=content;
    pill.setAttribute("visibility","visible");
  }
  if(!label.textContent)return;
  const width=Number(svg.dataset.chartWidth)||320,plot=svg.children[0];
  const margin=Math.min(Number(plot.dataset.left),Math.max(0,width-19));
  const span=Math.max(1,width-margin-18);
  const desired=label.textContent.length*6.8+12;
  const box=Math.min(desired,Math.max(1,width-4));
  const center=Math.min(width-2-box/2,Math.max(2+box/2,margin+span*Number(pill.dataset.fraction)));
  rect.setAttribute("x",center-box/2);rect.setAttribute("width",box);
  label.setAttribute("x",center);
  // Jen výjimečně (velmi malý panel) zmenšit písmo, aby text nevytekl.
  label.setAttribute("font-size",Math.min(11,11*Math.max(1,box-12)/Math.max(1,desired-12)));
}
