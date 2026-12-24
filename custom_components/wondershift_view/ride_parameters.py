"""Numerické hodnoty detailu; neplatná a chybějící data zůstávají mezerou."""
import math
from .ride_identity import WW

UNITS = {"SPEED_KMH":"km/h","RPM":"rpm","LEAN_DEG":"°","ODO_KM":"km","THROTTLE_PCT":"%","COOLANT_C":"°C","AMBIENT_C":"°C"}

def numeric(value):
    return value if type(value) in (int,float) and math.isfinite(value) else None

def parameters(props, gps_speed):
    moto = props.get("moto") or {}
    for key, label, unit, value in (
        ("can","Speed CAN","km/h",moto.get("SPEED_KMH")),
        ("gps","Speed GPS","km/h",gps_speed),
        ("rpm","RPM","rpm",moto.get("RPM")),
        ("height","Elevation","m",props.get("_route_height")),
        ("speed_auto","Speed CAN / GPS","km/h",moto.get("SPEED_KMH") if numeric(moto.get("SPEED_KMH")) is not None else gps_speed),
    ):
        if numeric(value) is not None:
            yield key,label,unit,value
    for group in ("moto","esp","state","dbc","gps"):
        fields = props.get(group) or {}
        if not isinstance(fields,dict): continue
        for key, raw in fields.items():
            if key.upper() in ("VIN", "VIN_SOURCE", "BRIDGE_MAC", "MAC"): continue
            if (group=="moto" and key in ("SPEED_KMH","RPM")) or (group=="gps" and key=="gps_speed_mps"):
                continue
            unit = UNITS.get(key,"")
            if group=="dbc":
                if not isinstance(raw,dict) or raw.get("mapped") is False: continue
                unit = str(raw.get("unit") or "")[:40]
                raw = raw.get("value")
            if numeric(raw) is not None:
                yield f"{group}:{key}",f"{key} · {group}",unit,raw

def gpx_telemetry(root):
    """Samostatné časované WW vzorky, včetně vzorků bez GPS."""
    result = {}
    for sample in root.iter(WW+"s"):
        at = sample.get("t")
        if not at: continue
        props = result.setdefault(at,{})
        if sample.get("fix_t"): props["_fix_time"]=sample.get("fix_t")
        for v in sample.findall(WW+"v"):
            group,key = v.get("g"),v.get("id")
            if group not in ("moto","esp","state","dbc","gps") or not key: continue
            try:
                raw=float(v.text)
                if not math.isfinite(raw): continue
            except (TypeError,ValueError):
                continue
            if group=="gps": key={"speed":"gps_speed_mps","accuracy":"accuracy_m"}.get(key,key)
            props.setdefault(group,{})[key]= {"value":raw,"unit":v.get("u",""),"mapped":True} if group=="dbc" else raw
    return result
