"""Validace profilů View nezávislá na úložišti; originální jízdy se nemění."""
from datetime import datetime
import re

def validate(data):
    if not isinstance(data,dict): raise ValueError("Invalid profiles")
    profiles,overrides=data.get("profiles",[]),data.get("overrides",{})
    if not isinstance(profiles,list) or len(profiles)>500 or not isinstance(overrides,dict): raise ValueError("Invalid profiles")
    ids=set(); vins=set(); intervals={}; out=[]
    for p in profiles:
        key,name,vin=p["id"],p["name"].strip(),p.get("vin","").strip().upper()
        if not isinstance(key,str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,80}",key) or key in ids or not name or len(name)>120: raise ValueError("Invalid profile")
        if vin and (not re.fullmatch(r"[A-HJ-NPR-Z0-9]{17}|[A-HJ-NPR-Z0-9]{3}[0-9]{4}",vin) or vin in vins): raise ValueError("Invalid or duplicate VIN")
        ids.add(key)
        if vin: vins.add(vin)
        rows=[]
        for a in p.get("assignments",[]):
            mac=a["mac"].lower().replace(":","").replace("-","")
            start=datetime.fromisoformat(a["from"])
            end=datetime.fromisoformat(a["to"]) if a.get("to") else None
            if not re.fullmatch(r"[0-9a-f]{12}",mac) or start.tzinfo is None or (end and (end.tzinfo is None or end<=start)): raise ValueError("Invalid identifier or interval")
            for lo,hi in intervals.setdefault(mac,[]):
                if (hi is None or start<hi) and (end is None or lo<end): raise ValueError("Overlapping Bridge assignments")
            intervals[mac].append((start,end))
            rows.append({"mac":mac,"from":start.isoformat(),"to":end.isoformat() if end else ""})
        out.append({"id":key,"name":name,"vin":vin,"assignments":rows})
    if any(not isinstance(k,str) or v not in ids for k,v in overrides.items()): raise ValueError("Invalid ride assignment")
    return {"profiles":out,"overrides":overrides}
