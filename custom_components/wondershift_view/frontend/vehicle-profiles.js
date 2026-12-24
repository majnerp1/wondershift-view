/** Profily jsou uloženy v HA, nikoliv v MQTT nebo v souborech jízd. */
const EMPTY={profiles:[],overrides:{}};
export const profileData = hass => hass?.states?.["sensor.wondershift_view_kniha_jizd"]?.attributes?.vehicle_profiles || EMPTY;
export function resolveProfile(ride,data) {
  const profiles=data.profiles||[];
  const manual=data.overrides?.[ride.id];
  if(manual) return profiles.find(p=>p.id===manual)||null;
  if(ride.vin_sources?.some(s=>String(s).toUpperCase()==="SIMULATOR")) return null;
  const vins=ride.vehicle_vins||[];
  if(vins.length) {
    if(vins.length!==1 || ride.vin_sources?.includes("SIMULATOR")) return null;
    return profiles.find(p=>p.vin===vins[0])||null;
  }
  const time=Date.parse(ride.start_at);
  const end=time+(Number.isFinite(ride.duration_s)?ride.duration_s*1000:0);
  const macs=ride.source_identifiers||[];
  if(!Number.isFinite(time)||macs.length!==1) return null;
  const matches=profiles.filter(p=>p.assignments?.some(a=>macs.includes(a.mac)&&Date.parse(a.from)<=time&&(!a.to||end<Date.parse(a.to))));
  return matches.length===1?matches[0]:null;
}
export function deviceProfile(d,hass,data) {
  const entities=Object.values(d.groups).flat();
  const identity=e=>[e.unique_id,e.entity_id].filter(Boolean).join(" ");
  const vinEntities=entities.filter(e=>/(?:^|_)vin(?:_|$|\s)/i.test(identity(e))&&!/vin_source/i.test(identity(e)));
  const sources=entities.filter(e=>/vin_source/i.test(identity(e))).map(e=>hass.states?.[e.entity_id]?.state).filter(Boolean);
  const vins=[...new Set(vinEntities.map(e=>hass.states?.[e.entity_id]?.state?.toUpperCase()).filter(v=>/^[A-HJ-NPR-Z0-9]{17}$|^[A-HJ-NPR-Z0-9]{3}[0-9]{4}$/.test(v||"")))];
  return resolveProfile({vehicle_vins:vins,vin_sources:sources,source_identifiers:d.suffix?.length===12?[d.suffix]:[],start_at:new Date().toISOString()},data);
}
