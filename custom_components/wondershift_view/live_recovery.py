"""Ruční obnova pouze potvrzených, souvislých CSV segmentů. Žádné automatické mazání."""
import csv
import gzip
import json
import math
import os
import re
from pathlib import Path
from tempfile import NamedTemporaryFile
from shutil import copyfileobj
from datetime import datetime

RIDE = re.compile(r"\d{8}-\d{6}_[a-zA-Z0-9]+")
PART = re.compile(r"(?P<ride>\d{8}-\d{6}_[a-zA-Z0-9]+)\.live(?:\.(?P<offset>\d{16}))?\.csv(?:\.gz)?$")


def split_ride(root, key):
    """ID je buď jízda, nebo kategorie/jízda; nikdy volná cesta od klienta."""
    parts = key.split("/")
    if len(parts) == 1 and RIDE.fullmatch(parts[0]):
        return root, parts[0]
    if len(parts) == 2 and RIDE.fullmatch(parts[1]):
        name, ride = parts
        if name and not name.startswith(".") and "\\" not in name and not re.fullmatch(r"\d{4}", name):
            folder = root / name
            if folder.is_dir() and not folder.is_symlink():
                return folder, ride
    raise ValueError("Neplatné ID jízdy nebo kategorie.")


def groups(root):
    """Live je v kořeni nebo jedné kategorii; stejně jako cesty Control."""
    result = {}
    folders = [root] + [p for p in root.iterdir()
                        if p.is_dir() and not p.is_symlink() and not p.name.startswith(".")
                        and not re.fullmatch(r"\d{4}", p.name) and "\\" not in p.name]
    for folder in folders:
        for p in folder.iterdir():
            match = PART.fullmatch(p.name)
            if match and not p.is_symlink() and p.is_file():
                key = (folder.relative_to(root) / match["ride"]).as_posix()
                result.setdefault(key, []).append((int(match["offset"] or 0), p))
    return result


def final_paths(root, key):
    folder, ride = split_ride(root, key)
    return [parent / (ride + suffix) for parent in (folder, folder / ride[:4]) if not parent.is_symlink()
            for suffix in ("_full_ride.gpx","_full_ride.gpx.gz","_full_ride.geojson","_full_ride.geojson.gz",".csv",".csv.gz")]


def has_full(root, key):
    return any(p.is_file() and not p.is_symlink() for p in final_paths(root, key))


def recovered_path(root, key):
    category, ride = split_ride(root, key)
    folder = category / ride[:4]
    if folder.is_symlink():
        raise ValueError("Neplatná složka archivu.")
    return folder / (ride + "_recovered_ride.geojson.gz")


def fingerprint(p):
    stat = p.stat()
    return dict(name=p.name, size=stat.st_size, mtime=stat.st_mtime_ns)


def pending(root):
    result=[]
    for ride, parts in sorted(groups(root).items(), reverse=True):
        if has_full(root, ride):
            continue
        result.append(dict(id=ride, parts=len(parts), bytes=sum(p.stat().st_size for _,p in parts),
                           recovered=recovered_path(root,ride).is_file(),
                           last_modified=max(p.stat().st_mtime for _,p in parts)))
    return result


def read_segment(p):
    return gzip.open(p,"rb") if p.suffix==".gz" else p.open("rb")


def finite(text):
    try:
        v=float(text)
        return v if math.isfinite(v) else None
    except (ValueError,TypeError):
        return None


def sample(row):
    t=row.get("utc")
    if not t or datetime.fromisoformat(t).tzinfo is None:
        raise ValueError("Chybí čas vzorku v CSV.")
    props={"kind":"sample","time":t}
    for key,col in (("gps_time","gps_utc"),("dbc_revision","dbc_revision")):
        if row.get(col): props[key]=row[col]
    for group in ("moto","esp","state","dbc","gatt_meta"):
        val=json.loads(row.get(group+"_json") or "{}")
        if not isinstance(val,dict):raise ValueError("Neplatný JSON v CSV.")
        props[group]=val
    for col,key in (("speed_kmh","SPEED_KMH"),("rpm","RPM"),("odo_km","ODO_KM")):
        v=finite(row.get(col))
        if v is not None:props["moto"].setdefault(key,v)
    props["gps"]={k:v for k in ("gps_speed_mps","accuracy_m") if (v:=finite(row.get(k))) is not None}
    lat,lon=finite(row.get("latitude")),finite(row.get("longitude"))
    geo=None
    if lat is not None and lon is not None and abs(lat)<=90 and abs(lon)<=180:
        coords=[lon,lat];h=finite(row.get("altitude_m"))
        if h is not None:coords.append(h)
        geo={"type":"Point","coordinates":coords}
    return {"type":"Feature","geometry":geo,"properties":props}


def recover(root, ride, validate):
    """Ověří byte offset, GZIP CRC a snapshot souborů; chybějící segment = žádný výstup."""
    dest=recovered_path(root,ride)
    if dest.exists() or has_full(root,ride):
        raise ValueError("Jízda už má archiv nebo obnovenou kopii.")
    parts=sorted(groups(root).get(ride,[]))
    if not parts:raise ValueError("Žádné Live části.")
    marks=[fingerprint(p) for _,p in parts]
    dest.parent.mkdir(exist_ok=True)
    ready=None
    try:
        with NamedTemporaryFile(mode="w+b") as csvfile:
            expected=0
            for offset,p in parts:
                if offset!=expected:raise ValueError("Mezera nebo překryv Live částí; záloha ponechána.")
                with read_segment(p) as src:copyfileobj(src,csvfile,1024*64)
                expected=csvfile.tell()
                if expected<=offset:raise ValueError("Prázdná Live část.")
                csvfile.seek(-1,os.SEEK_END)
                if csvfile.read(1)!=b"\n":raise ValueError("Neúplný poslední řádek.")
            csvfile.flush()
            csvfile.seek(0)
            import io
            with io.TextIOWrapper(csvfile,encoding="utf-8-sig",newline="") as inp:
                rows=csv.DictReader(inp,strict=True)
                if not rows.fieldnames or "utc" not in rows.fieldnames:raise ValueError("Chybí hlavička CSV.")
                with NamedTemporaryFile(dir=dest.parent,suffix=".geojson.gz",prefix=".recovery-",delete=False) as tmp:
                    ready=Path(tmp.name)
                with gzip.open(ready,"wt",encoding="utf-8") as out:
                    out.write('{"type":"FeatureCollection","recovered":true,"live_sources":'+json.dumps(marks)+',"features":[')
                    count=0
                    coords=[]
                    for row in rows:
                        if None in row or any(v is None for v in row.values()):raise ValueError("Neúplný řádek CSV.")
                        item=sample(row)
                        if count:out.write(",")
                        out.write(json.dumps(item,ensure_ascii=False,allow_nan=False))
                        if item["geometry"]:coords.append(item["geometry"]["coordinates"][:2])
                        count+=1
                    if not count:raise ValueError("Prázdná jízda.")
                    if len(coords)>1:out.write(","+json.dumps({"type":"Feature","geometry":{"type":"LineString","coordinates":coords},"properties":{"kind":"track"}}))
                    out.write("]}")
        # Záloha se mohla během obnovy změnit. Znovu ověř všechny části, nic nemaž.
        if [fingerprint(p) for _,p in sorted(groups(root).get(ride,[]))]!=marks:
            raise ValueError("Záloha se během obnovy změnila. Ukonči jízdu a zkus znovu.")
        validate(ready)
        if dest.exists() or has_full(root,ride):
            raise ValueError("Mezitím vznikl originální archiv.")
        os.replace(ready,dest)
        return dest
    finally:
        if ready is not None:ready.unlink(missing_ok=True)


def cleanup(root, ride, validate):
    """Smaže pouze přesně ty části, ze kterých vznikl ověřený obnovený archiv."""
    dest=recovered_path(root,ride)
    if not dest.is_file() or dest.is_symlink():raise ValueError("Nejdřív obnov jízdu.")
    validate(dest)
    with gzip.open(dest,"rt",encoding="utf-8") as src:data=json.load(src)
    marks=data.get("live_sources")
    if not data.get("recovered") or not isinstance(marks,list):raise ValueError("Neplatný obnovený archiv.")
    known={m["name"]:m for m in marks}
    paths=[p for _,p in groups(root).get(ride,[])]
    if any(known.get(p.name)!=fingerprint(p) for p in paths):
        raise ValueError("Live se změnilo. Nic neodstraněno.")
    for p in paths:
        if fingerprint(p)!=known[p.name]:raise ValueError("Záloha se změnila.")
        p.unlink()
    return len(paths)
