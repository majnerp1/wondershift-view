"""Nedestruktivní časové propojení. Originály a statistiky zůstávají oddělené."""
from datetime import datetime, timezone
import math
from copy import deepcopy

def seconds(iso):
    try:return datetime.fromisoformat(iso).timestamp()
    except (TypeError,ValueError):return None

def validate_links(raw,rides,previous=None):
    ids={r["id"]:r for r in rides}
    if not isinstance(raw,dict) or len(raw)>10000:raise ValueError("Invalid links")
    # Skryté originály a odstraněné odvozené jízdy mohou mít uložené
    # propojení. Nezměněná neaktivní pravidla zachováme pro případ Undo,
    # ale nesmějí blokovat nové propojení viditelné jízdy.
    previous=previous or {}
    dormant={key:spec for key,spec in raw.items()
             if key in previous and spec==previous[key] and isinstance(spec,dict)
             and (key not in ids or any(isinstance(row,dict) and row.get("id") not in ids
                                       for row in spec.get("sources",[])))}
    active={key:spec for key,spec in raw.items() if key not in dormant}
    result=dict(dormant);used=set()
    reserved={row["id"] for r in rides for row in r.get("inherited_links",{}).get("sources",[])}
    for primary,spec in active.items():
        if primary not in ids or not isinstance(spec,dict):raise ValueError("Unknown primary")
        a=seconds(ids[primary].get("start_at"));duration=ids[primary].get("duration_s")
        if a is None or not duration:raise ValueError("Missing primary time")
        rows=[]
        for row in spec.get("sources",[]):
            key=row["id"];offset=float(row.get("offset",0))
            if key not in ids or key==primary or key in used or key in reserved or key in active or not math.isfinite(offset) or abs(offset)>86400:raise ValueError("Invalid or duplicate link")
            b=seconds(ids[key].get("start_at"));length=ids[key].get("duration_s")
            if b is None or not length or b+offset>a+duration or b+offset+length<a:raise ValueError("No time overlap")
            rows.append({"id":key,"offset":offset});used.add(key)
        if rows:
            position=spec.get("position","auto")
            if position not in ("auto","main",*[r["id"] for r in rows]):raise ValueError("Unknown position source")
            choices=spec.get("parameters",{})
            if not isinstance(choices,dict):raise ValueError("Invalid parameter sources")
            allowed=("auto","main",*[r["id"] for r in rows])
            if any(k not in ("gps","height","speed_auto") or v not in allowed for k,v in choices.items()):raise ValueError("Unknown parameter source")
            result[primary]={"sources":rows,"position":position,"parameters":choices}
    return result

def combine(main,others,spec):
    import bisect
    main=deepcopy(main)
    start=seconds(main["summary"].get("start_at"));duration=main["summary"].get("duration_s")
    if start is None or not duration:return main
    meta=main["parameters"];series=main["parameter_series"];position=spec.get("position","auto")
    sources=[];selected=None;linked_events=[];linked_notes={}
    choices=spec.get("parameters",{})
    has_main_position=any(seconds(row[2]) is not None for row in main["route_points"])
    for source,detail in others:
        origin=seconds(detail["summary"].get("start_at"))
        if origin is None:continue
        shift=origin+source["offset"]-start
        key=source["id"];name=key.split("/")[-1]
        sources.append(key)
        linked_notes.update({n["id"]:n for n in detail.get("ride_notes",[])})
        for marker in detail["map_geojson"]["features"]:
            props=marker["properties"]
            if props.get("kind") not in ("lap","note"):continue
            at=seconds(props.get("Čas"))
            if at is not None and 0<=at+source["offset"]-start<=duration:
                linked_events.append((at+source["offset"]-start,props))
        for param,points in detail["parameter_series"].items():
            values=[[t+shift,v] for t,v in points if 0<=t+shift<=duration]
            if not values:continue
            k="linked:"+key+":"+param
            info=detail["parameters"].get(param,{"label":param,"unit":""})
            meta[k]={**info,"label":info["label"]+" · "+name}
            series[k]=values
            # Missing standard data: use first available source explicitly.
            if param in ("gps","height","speed_auto") and (choices.get(param) == key or (choices.get(param,"auto")=="auto" and not series.get(param))):
                meta[param]={**info,"label":info["label"]+" · "+name};series[param]=values
        if key==position or (position=="auto" and not has_main_position and selected is None):
            points=[]
            for row in detail["route_points"]:
                at=seconds(row[2])
                if at is None or not 0<=at+source["offset"]-start<=duration:continue
                points.append([*row[:2],datetime.fromtimestamp(at+source["offset"],timezone.utc).isoformat(),None,row[4],row[5]])
            if points:selected=points
    from bisect import bisect_left
    if selected:
        from .archive import feature
        selected.sort(key=lambda row:seconds(row[2]))
        lines=[];line=[];last=None
        for row in selected:
            at=seconds(row[2])
            if last is not None and at-last>120:
                if len(line)>1:lines.append(line)
                line=[]
            line.append(row[:2]);last=at
        if len(line)>1:lines.append(line)
        main["route_points"]=selected
        # Volba jiného GPS zdroje nesmí smazat události a extrema hlavní jízdy.
        original_markers=[m for m in main["map_geojson"]["features"]
                          if m["properties"]["kind"] not in ("track","start","finish")]
        main["map_geojson"]["features"]=[feature("track",l) for l in lines]+[feature("start",selected[0][:2],Název="Start"),feature("finish",selected[-1][:2],Název="Cíl")]+original_markers
        main["summary"]["position_linked"]=True
    timed=[(seconds(row[2])-start,row[:2]) for row in main["route_points"] if seconds(row[2]) is not None]
    timed.sort()
    times=[x[0] for x in timed]
    if times:
        from .archive import feature
        for at,props in linked_events:
            i=bisect_left(times,at)
            j=min((max(0,i-1),min(len(times)-1,i)),key=lambda j:abs(times[j]-at))
            if abs(times[j]-at)<=5:
                fields={k:v for k,v in props.items() if k not in ("kind","Čas")}
                display_time=datetime.fromtimestamp(start+at,timezone.utc).isoformat()
                main["map_geojson"]["features"].append(feature(props["kind"],timed[j][1],Čas=display_time,**fields))
                # Pro editaci zachovat originální identitu, čas zobrazení je jen posun.
                note=linked_notes.get(props.get("note_id"))
                if note and not any(n["id"]==note["id"] for n in main.get("ride_notes",[])):
                    main.setdefault("ride_notes",[]).append({**note,"display_time":display_time})
        for param,values in series.items():
            if not param.startswith("linked:"):continue
            numeric=[p for p in values if isinstance(p[1],(int,float))]
            if not numeric:continue
            for kind,point in (("min",min(numeric,key=lambda p:p[1])),("max",max(numeric,key=lambda p:p[1]))):
                i=bisect_left(times,point[0])
                j=min((max(0,i-1),min(len(times)-1,i)), key=lambda j:abs(times[j]-point[0]))
                if abs(times[j]-point[0])<=5:
                    info=meta[param]
                    main["map_geojson"]["features"].append(feature(kind+"_param:"+param,timed[j][1],Název=info["label"],Hodnota=str(round(point[1],2))+" "+info.get("unit","")))
    main["linked_sources"]=sources
    return main
