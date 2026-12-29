/** Jednotný vzhled extrémů v 2D, 3D i exportu, bez vazby na jazyk. */
export const extremeKind=k=>/^(min|max)_/.test(String(k));
export const eventColor="#7c3aed";
export const eventKey=k=>/(?:^|:)abs_intervention$/i.test(k);
export const eventKinds=["abs","lap","note"];
export const customMarkerKind=k=>extremeKind(k)||eventKinds.includes(k);
export const extremeColor=(edge)=>edge==="min"?"#2563eb":"#b45309";
const known={speed:"SPD",speedauto:"SPD",speedkmh:"SPD",speedgps:"GPS",gps:"GPS",speedcan:"CAN",can:"CAN",
  height:"ALT",elevation:"ALT",altitude:"ALT",gpsalt:"ALT",rpm:"RPM",lean:"LEAN",leandeg:"LEAN",
  heartrate:"HR",hr:"HR",cadence:"CAD",fractionalcadence:"FCAD",distance:"DIST",temperature:"TEMP",
  ambient:"EXT",ambientc:"EXT",airtemperature:"EXT",coolant:"COOL",coolantc:"COOL",intakeairtemp:"IAT",
  power:"PWR",voltage:"V",voltagecan:"V",fuelliterscandidate:"FUEL",fuelpct:"FUEL",fuel:"FUEL",
  throttle:"GAS",throttlepct:"GAS",fronttire:"TP-F",reartire:"TP-R",tirefrontbar:"TP-F",tirerearbar:"TP-R",
  odometer:"ODO",odokm:"ODO",gearcode:"GEAR",frontbrake:"BRK",braking:"BRK",acceleration:"ACC"};
export function abbreviation(key){
  const raw=String(key).replace(/^(min|max)_param:/,"").replace(/^(min|max)_/,"").split(":").at(-1);
  const norm=raw.replace(/[^a-z0-9]/gi,"").toLowerCase();
  if(Object.hasOwn(known,norm))return known[norm];
  if(/^unknown_\d+$/i.test(raw))return "U"+raw.split("_").at(-1);
  const words=raw.replace(/([a-z0-9])([A-Z])/g,"$1 $2").split(/[^a-zA-Z0-9]+/).filter(Boolean);
  return (words.length>1?words.map(w=>w[0]).join(""):norm).toUpperCase().slice(0,5)||"PAR";
}
export function extremeStyle(kind){
  if(eventKinds.includes(kind))return {edge:"event",color:eventColor,short:kind.toUpperCase(),triangle:""};
  if(!extremeKind(kind))return null;
  const edge=kind.startsWith("min_")?"min":"max";
  return {edge,color:extremeColor(edge),short:abbreviation(kind),triangle:edge==="min"?"▼":"▲"};
}
export const markerSize=36;
export const valueHeight=26;
const textSize=short=>short.length<=3?14:short.length===4?11.8:10;
const escapeText=value=>String(value??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
// Hodnota a jednotka z existujícího detailu; bez odhadování chybějících dat.
export function markerValue(properties){
  if(properties?.kind==="note"||(properties?.kind==="lap"&&properties.Hodnota))return {number:String(properties.Hodnota||properties.Název||"").slice(0,16),unit:""};
  if(!extremeKind(properties?.kind))return null;
  if(properties.Úhel_deg!=null&&Number.isFinite(Number(properties.Úhel_deg)))return {number:String(properties.Úhel_deg),unit:"°"};
  const match=String(properties.Hodnota??"").trim().match(/^([−+-]?[\d]+(?:[.,]\d+)?(?:[eE][+-]?\d+)?)\s*(.*)$/);
  return match?{number:match[1],unit:match[2]}:null;
}
export function badgeHeight(value){return markerSize+(value?valueHeight:0);}
export function extremeSvg(style,value=null,stem=0){
  const {edge,color,short}=style,min=edge==="min",event=edge==="event";
  if(event&&!["NOTE","LAP"].includes(style.short))value=null;
  const triangle=event?"":`<path d="${min?"M15 27 L21 27 L18 31 Z":"M15 9 L21 9 L18 5 Z"}" fill="${color}"/>`;
  const width=short.length>=3?` textLength="${Math.min(25,short.length*8)}" lengthAdjust="spacingAndGlyphs"`:"";
  const height=badgeHeight(value);
  const numberSize=value?Math.min(12,48/Math.max(1,String(value.number).length)):12;
  const unitSize=value?Math.min(8,45/Math.max(1,String(value.unit).length)):8;
  const box=value?`<rect x="1.1" y="37.5" width="33.8" height="23.4" rx="4" fill="white" stroke="${color}" stroke-width="1.4"/><text x="18" y="${value.unit?48:53}" text-anchor="middle" fill="${color}" font-family="Arial,sans-serif" font-weight="700" font-size="${numberSize}">${escapeText(value.number)}</text>${value.unit?`<text x="18" y="57.5" text-anchor="middle" fill="${color}" font-family="Arial,sans-serif" font-size="${unitSize}">${escapeText(value.unit)}</text>`:""}`:"";
  const line=stem?`<path d="M18 ${height} V${height+stem-2}" stroke="${color}" stroke-width="1.5"/><circle cx="18" cy="${height+stem-2}" r="2" fill="${color}"/>`:"";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="${height+stem}" viewBox="0 0 36 ${height+stem}" aria-hidden="true"><circle cx="18" cy="18" r="16.8" fill="white" stroke="${color}" stroke-width="1.5"/>${triangle}<text x="18" y="18" dominant-baseline="central" text-anchor="middle" fill="${color}" font-family="Arial,sans-serif" font-weight="700" font-size="${textSize(short)}"${width}>${escapeText(short)}</text>${box}${line}</svg>`;
}
export function paintExtreme(ctx,x,y,style,size=markerSize,value=null){
  const min=style.edge==="min",event=style.edge==="event";
  if(event&&!["NOTE","LAP"].includes(style.short))value=null;
  ctx.save();ctx.translate(x-size/2,y-size/2);ctx.scale(size/36,size/36);
  ctx.fillStyle="#fff";ctx.strokeStyle=style.color;ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(18,18,16.8,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle=style.color;
  if(!event){ctx.beginPath();ctx.moveTo(15,min?27:9);ctx.lineTo(21,min?27:9);ctx.lineTo(18,min?31:5);ctx.closePath();ctx.fill();}
  ctx.font="bold "+textSize(style.short)+"px Arial,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  ctx.fillText(style.short,18,18,25);
  if(value){
    ctx.fillStyle="#fff";ctx.strokeStyle=style.color;ctx.lineWidth=1.4;
    ctx.beginPath();ctx.roundRect(1.1,37.5,33.8,23.4,4);ctx.fill();ctx.stroke();
    ctx.fillStyle=style.color;ctx.textBaseline="alphabetic";
    ctx.font="bold "+Math.min(12,48/Math.max(1,String(value.number).length))+"px Arial,sans-serif";
    ctx.fillText(value.number,18,value.unit?48:53,27);
    if(value.unit){ctx.font=Math.min(8,45/Math.max(1,String(value.unit).length))+"px Arial,sans-serif";ctx.fillText(value.unit,18,57.5,27);}
  }
  ctx.restore();
}
export const minChoice=key=>"@min:"+key;
export const choiceKey=key=>key.startsWith("@min:")?key.slice(5):key;
export const choiceEdge=key=>key.startsWith("@min:")?"min":"max";

// Párování pouze přes neměnnou identitu zdrojového bodu a případný původní čas LAP.
// Nejednoznačné historické vazby ponechat oddělené, nikdy nepárovat jen polohu.
export function pairLapNotes(features){
  const laps=features.filter(m=>m.properties.kind==="lap");
  const notes=features.filter(m=>m.properties.kind==="note"&&m.properties.note_id);
  const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===3&&a.every((v,i)=>v===b[i]);
  const candidates=new Map(notes.map(n=>[n,laps.filter(l=>same(n.properties.point_ref,l.properties.point_ref)&&(!n.properties.lap_time||n.properties.lap_time===l.properties.lap_time))]));
  const pairs=new Map();
  for(const [n,list] of candidates)if(list.length===1&&[...candidates.values()].filter(v=>v.includes(list[0])).length===1)pairs.set(list[0],n);
  return pairs;
}
// Zobrazit jednu značku, jen pokud jsou oba typy právě vybrané; samostatné filtry fungují dál.
export function mergeLapMarkers(features,pairs=pairLapNotes(features)){
  const selected=new Set(features),hidden=new Set();
  for(const [lap,note] of pairs)if(selected.has(lap)&&selected.has(note))hidden.add(note);
  return features.filter(m=>!hidden.has(m)).map(m=>{
    const n=pairs.get(m);return n&&hidden.has(n)?{...m,properties:{...m.properties,Hodnota:n.properties.Hodnota,Poznámka:n.properties.Poznámka}}:m;
  });
}
