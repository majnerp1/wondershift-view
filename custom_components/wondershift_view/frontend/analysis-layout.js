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
