"""FIT pouze čteme; dekódované record zprávy převádíme na interní GeoJSON vzorky."""
from datetime import datetime, timezone
from math import isfinite

def fit_geojson(source):
    import fitdecode
    rows=[]
    try:
        with fitdecode.FitReader(source, check_crc=fitdecode.CrcCheck.RAISE, error_handling=fitdecode.ErrorHandling.RAISE) as reader:
            for frame in reader:
                if not isinstance(frame, fitdecode.FitDataMessage) or frame.name!="record":
                    continue
                fields={f.name:f for f in frame.fields}
                def value(key):
                    f=fields.get(key)
                    return f.value if f else None
                t=value("timestamp")
                if not isinstance(t,datetime): continue
                if t.tzinfo is None:t=t.replace(tzinfo=timezone.utc)
                lon,lat=value("position_long"),value("position_lat")
                def numeric(x):return type(x) in (float,int) and isfinite(x)
                coord=None
                if numeric(lon) and numeric(lat):
                    lon,lat=lon*180/2**31,lat*180/2**31
                    if abs(lon)<=180 and abs(lat)<=90:coord=[lon,lat]
                height=value("enhanced_altitude")
                if not numeric(height):height=value("altitude")
                if coord is not None and numeric(height):coord.append(height)
                speed=value("enhanced_speed")
                if not numeric(speed):speed=value("speed")
                extras={}
                for name,f in fields.items():
                    if name in ("timestamp","position_lat","position_long","speed","enhanced_speed","altitude","enhanced_altitude") or not numeric(f.value):continue
                    extras[name]={"value":f.value,"unit":str(f.units or ""),"mapped":True}
                props={"kind":"sample","time":t.isoformat(),"gps":{"gps_speed_mps":speed},"dbc":extras}
                if numeric(height):props["_route_height"]=height
                rows.append({"type":"Feature","geometry":{"type":"Point","coordinates":coord} if coord is not None else None,"properties":props})
    except (fitdecode.FitError, IndexError, OverflowError) as exc:
        raise ValueError("Invalid FIT") from exc
    if not rows:raise ValueError("FIT has no timed records")
    # Keep separate track segments if the recorder has a genuine break.
    rows.sort(key=lambda r:r["properties"]["time"])
    segments=[];line=[];last=None
    for row in rows:
        at=datetime.fromisoformat(row["properties"]["time"])
        coord=(row.get("geometry") or {}).get("coordinates")
        if not coord or (last and (at-last).total_seconds()>120):
            if line:segments.append(line)
            line=[]
        if coord:line.append(coord[:2])
        last=at
    if line:segments.append(line)
    return {"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"LineString","coordinates":line},"properties":{"kind":"track"}} for line in segments]+rows}
