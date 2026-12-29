"""Čte export WonderShift a ukládá souhrny do obnovitelného SQLite indexu."""
from collections import defaultdict, deque
from contextlib import closing
from datetime import datetime
from functools import lru_cache
import json
import gzip
import os
from tempfile import NamedTemporaryFile
from uuid import uuid4
from math import asin, cos, isfinite, radians, sin, sqrt
from pathlib import Path
import re
import sqlite3
from statistics import median
from xml.etree import ElementTree

from .ride_identity import RideIdentity
from .activity_types import summary_of, categories
from .ride_parameters import parameters, gpx_telemetry

SUFFIX = "_full_ride"
RECOVERED_SUFFIX = "_recovered_ride"

def ride_format(path):
    """Rozpozná formát i při transparentní GZIP kompresi."""
    return Path(path.stem).suffix.lower() if path.suffix.lower() == ".gz" else path.suffix.lower()

def ride_stem(path):
    plain = Path(path.stem) if path.suffix.lower() == ".gz" else path
    return plain.stem

def ride_open(path, text=False):
    mode = "rt" if text else "rb"
    kw = {"encoding": "utf-8-sig"} if text else {}
    return gzip.open(path, mode, **kw) if path.suffix.lower() == ".gz" else path.open(mode, **kw)



def number(value):
    return value if type(value) in (int, float) and isfinite(value) else None


def filtered_gps_speeds(samples):
    """Vyřadí neplatné rychlosti a krátké špičky obklopené pomalejší jízdou."""
    raw = []
    for _, _, props in samples:
        value = number((props.get("gps") or {}).get("gps_speed_mps"))
        raw.append(value * 3.6 if value is not None and 0 <= value <= 300 / 3.6 else None)
    result = raw.copy()
    for i, (time, _, _) in enumerate(samples):
        if time is None or raw[i] is None:
            continue
        before = []
        after = []
        for j in range(max(0, i - 8), min(len(raw), i + 9)):
            neighbor_time = samples[j][0]
            if j == i or neighbor_time is None or raw[j] is None:
                continue
            age = (neighbor_time - time).total_seconds()
            if -8 <= age < 0:
                before.append(raw[j])
            elif 0 < age <= 8:
                after.append(raw[j])
        if len(before) >= 2 and len(after) >= 2:
            reference = max(median(before), median(after))
            if raw[i] - reference > max(25, reference * 0.35):
                result[i] = None
    return result


def timestamp(value):
    try:
        time = datetime.fromisoformat(value)
        return time if time.tzinfo else None
    except (TypeError, ValueError):
        return None


def point(value):
    if isinstance(value, list) and len(value) >= 2:
        lon, lat = map(number, value[:2])
        if lon is not None and lat is not None and abs(lon) <= 180 and abs(lat) <= 90:
            return [lon, lat]
    return None


def distance(a, b):
    lon1, lat1, lon2, lat2 = map(radians, a + b)
    h = sin((lat2-lat1)/2)**2 + cos(lat1)*cos(lat2)*sin((lon2-lon1)/2)**2
    return 12742 * asin(sqrt(min(1, h)))


def feature(kind, coordinates, **properties):
    geometry = "LineString" if kind == "track" else "Point"
    return {"type": "Feature", "geometry": {"type": geometry, "coordinates": coordinates},
            "properties": {"kind": kind, **properties}}


def read_ride(path, zone, detail=False, geometry_only=False, data=None, editor_data=False):
    """Používá časované vzorky i bez GPS a nepřeklenuje oddělené GPX segmenty."""
    identity = RideIdentity()
    activity = {}
    segments, samples, elevation = [], [], []
    embedded_events=[]
    elevation_km = 0.0
    extrema = {}
    route_points = []
    parameter_meta, parameter_series, parameter_extrema = {}, defaultdict(list), {}

    def observe(kind, value, coord):
        if not detail or value is None or coord is None:
            return
        for prefix, compare in (("min", min), ("max", max)):
            key = f"{prefix}_{kind}"
            if key not in extrema or compare(extrema[key][0], value) != extrema[key][0]:
                extrema[key] = (value, coord)

    def add_height(profile, coord, height):
        if height is None:
            if profile:
                elevation.append(profile)
            return []
        profile.append([round(elevation_km, 5), height])
        observe("elevation", height, coord)
        return profile
    if ride_format(path) in (".geojson", ".fit"):
        if ride_format(path)==".fit":
            from .fit_reader import fit_geojson
            with ride_open(path) as source:data=fit_geojson(source)
        if data is None:
            with ride_open(path,text=True) as source:
                data = json.load(source)
        if not isinstance(data, dict) or data.get("type") != "FeatureCollection":
            raise ValueError("Neplatná kolekce GeoJSON")
        if not geometry_only:
            identity.geojson(data)
            # FIT reader poskytuje originální názvy sportu; GeoJSON může stejné
            # metadata nést při nedestruktivní úpravě.
            info=data.get("properties") or {}
            activity=summary_of(info.get("activity_sports") or [],info.get("activity_sub_sports") or [])
        profile, previous = [], None
        for item in data["features"]:
            geom = item.get("geometry") or {}
            props = item.get("properties") or {}
            coords = geom.get("coordinates")
            if geom.get("type") in ("LineString", "MultiLineString"):
                if props.get("edit_segment"):
                    if profile:
                        elevation.append(profile)
                    profile, previous = [], None
                for line in ([coords] if geom["type"] == "LineString" else coords):
                    segments.append([p for coord in line if (p := point(coord))])
            elif props.get("kind") in ("lap","note"):
                coord=point(coords)
                if coord and detail:
                    embedded_events.append(feature(props["kind"],coord,**{k:props[k] for k in ("Název","Hodnota","Poznámka","Čas") if k in props}))
            elif props.get("kind") == "sample" or geom.get("type") == "Point":
                coord = point(coords)
                samples.append((timestamp(props.get("time")), coord, props))
                if detail and coord and not props.get("_telemetry_only"):
                    if previous is not None:
                        elevation_km += distance(previous, coord)
                    height = number(coords[2]) if len(coords) > 2 else None
                    props = {**props, "_route_height": height}
                    samples[-1] = (timestamp(props.get("time")), coord, props)
                    profile = add_height(profile, coord, height)
                    previous = coord
        if profile:
            elevation.append(profile)
    else:
        with ride_open(path) as source:
            root = ElementTree.parse(source).getroot()
        if root.tag.split("}")[-1] != "gpx":
            raise ValueError("Neplatný soubor GPX")
        if not geometry_only:
            identity.gpx(root)
            activity=summary_of([trk.findtext("{*}type") for trk in root.findall("{*}trk")])
        extra = {timestamp(k): v for k,v in gpx_telemetry(root).items() if timestamp(k)} if not geometry_only else {}
        fixes={}
        segment_number = 1
        for segment in root.findall(".//{*}trkseg"):
            line, profile = [], []
            previous_time = None
            for node in segment.findall("{*}trkpt"):
                coord = point([float(node.attrib["lon"]), float(node.attrib["lat"])])
                if coord:
                    if detail:
                        if line:
                            elevation_km += distance(line[-1], coord)
                        try:
                            height = number(float(node.findtext("{*}ele", "")))
                        except ValueError:
                            height = None
                        profile = add_height(profile, coord, height)
                    if not geometry_only:
                        time = timestamp(node.findtext("{*}time"))
                        speed = None
                        if time and previous_time and line:
                            seconds = (time - previous_time).total_seconds()
                            if seconds > 0:
                                speed = distance(line[-1], coord) * 1000 / seconds
                        props = extra.pop(time, {})
                        fixes[time]=(coord,height if detail else None)
                        try:
                            stored=float(node.findtext(".//{urn:bmw-wonderwheel:ride:1}gpsSpeed", ""))
                            if number(stored) is not None and stored>=0: speed=stored
                        except ValueError:
                            pass
                        props.setdefault("gps", {}).setdefault("gps_speed_mps", speed)
                        props["_route_height"] = height if detail else None
                        for ext in node.findall(".//{*}extensions//*"):
                            name=ext.tag.split("}")[-1].lower()
                            units={"hr":"bpm","cad":"rpm","atemp":"°C","wtemp":"°C","power":"W"}
                            if name not in units: continue
                            try:v=number(float(ext.text))
                            except (ValueError,TypeError):continue
                            if v is not None:props.setdefault("gpx",{})[name]={"value":v,"unit":units[name],"mapped":True}
                        samples.append((time, coord, props))
                        if detail:
                            samples[-1][2]["_editor_point"] = [None, segment_number, len(line) + 1]
                        previous_time = time
                    line.append(coord)
            segments.append(line)
            if line:
                segment_number += 1
            if profile:
                elevation.append(profile)
        if not geometry_only:
            for at,props in extra.items():
                coord,height=fixes.get(timestamp(props.get("_fix_time")),(None,None))
                props["_telemetry_only"]=True
                props["_route_height"]=height
                samples.append((at,coord,props))
    if not any(segments):
        segments = [[coord for _, coord, _ in samples if coord]]
    segments = [line for line in segments if line]
    if geometry_only:
        return segments
    if editor_data:
        return segments, samples, identity.summary(), activity
    times = [time for time, _, _ in samples if time]
    fallback = re.match(r"^\d{8}-\d{6}", path.name)
    start = min(times) if times else (
        datetime.strptime(fallback[0], "%Y%m%d-%H%M%S").replace(tzinfo=zone) if fallback else None)
    gps_km = sum(distance(a, b) for line in segments for a, b in zip(line, line[1:]))
    odo, speeds, gps_speeds, combined_speeds, markers = [], [], [], [], []
    charts = {"can": [], "gps": [], "rpm": []}
    abs_active, lean = False, None
    lap_rows = []
    ordered = sorted(samples, key=lambda row: row[0].timestamp() if row[0] else float("inf"))
    for (time, coord, props), speed_gps in zip(ordered, filtered_gps_speeds(ordered)):
        moto = props.get("moto") or {}
        speed, rpm = map(number, (moto.get("SPEED_KMH"), moto.get("RPM")))
        reading = number(moto.get("ODO_KM"))
        if time and reading is not None and reading >= 0:
            odo.append((time, reading))
        if speed is not None:
            speeds.append(speed)
        if speed_gps is not None:
            gps_speeds.append(speed_gps)
        if speed is not None or speed_gps is not None:
            combined_speeds.append(speed if speed is not None else speed_gps)
        if not detail:
            continue
        for key,label,unit,value in parameters(props, speed_gps):
            parameter_meta[key] = {"label":label,"unit":unit}
            if time and start:
                parameter_series[key].append([(time-start).total_seconds(),value])
            if coord:
                for prefix,cmp in (("min",lambda a,b:a<b),("max",lambda a,b:a>b)):
                    k=(prefix,key)
                    if k not in parameter_extrema or cmp(value,parameter_extrema[k][0]):
                        parameter_extrema[k]=(value,coord,time)
        if coord and not props.get("_telemetry_only"):
            route_points.append([*coord, time.isoformat() if time else None, speed, speed_gps, props.get("_route_height")])
            if props.get("_editor_point"):
                route_points[-1].append(props["_editor_point"])
        if coord and not props.get("_telemetry_only"):
            for lap in props.get("_manual_laps",[]):
                if isinstance(lap,str) and timestamp(lap) and start and start<=timestamp(lap)<=max(times):
                    # Zachovat identitu konkrétního vzorku i při shodných souřadnicích.
                    marker=feature("lap",coord,Název="LAP",Čas=lap)
                    markers.append(marker)
                    lap_rows.append((marker,route_points[-1]))
        observe("speed_can", speed, coord)
        observe("speed_gps", speed_gps, coord)
        for key, val in zip(charts, (speed, speed_gps, rpm)):
            if time and val is not None:
                charts[key].append([(time-start).total_seconds(), val])
        active = moto.get("ABS_INTERVENTION")
        if active is True or (number(active) is not None and active > 0):
            if not abs_active and coord:
                markers.append(feature("abs", coord, Název="Zásah ABS",
                                       Čas=time.astimezone(zone).isoformat() if time else None,
                                       Rychlost_kmh=speed if speed is not None else speed_gps))
            abs_active = True
        elif active is False or number(active) == 0:
            abs_active = False
        angle = number(moto.get("LEAN_DEG"))
        if coord and angle is not None and (lean is None or abs(angle) > abs(lean[0])):
            lean = angle, coord
    odo_km = None
    if len(odo) >= 2 and all(a[1] <= b[1] for a, b in zip(odo, odo[1:])):
        delta = odo[-1][1]-odo[0][1]
        near_ends = times and (odo[0][0]-min(times)).total_seconds() <= 30 and (max(times)-odo[-1][0]).total_seconds() <= 30
        if near_ends and (delta > 0 or gps_km < 0.1):
            odo_km = delta
    summary = {"start_at": start.isoformat() if start else None, "has_timestamps": bool(times),
               "duration_s": (max(times)-min(times)).total_seconds() if len(times) >= 2 else None,
               "distance_gps_km": round(gps_km, 3) if segments else None,
               "distance_km": round(odo_km, 3) if odo_km is not None else (round(gps_km, 3) if segments else None),
               "distance_source": "ODO" if odo_km is not None else ("GPS" if segments else None),
               "odo_start_km": odo[0][1] if odo else None, "odo_end_km": odo[-1][1] if odo else None,
               "max_speed_can_kmh": max(speeds, default=None), "max_speed_gps_kmh": max(gps_speeds, default=None),
               "max_speed_auto_kmh": max(combined_speeds, default=None)}
    # Motocykl pouze při skutečném motorovém signálu (nikoli podle rychlosti,
    # jména souboru, současné MAC či přiřazeného profilu).
    if not activity.get("activity_types") and any(
        any(number(v) is not None for v in (props.get("moto") or {}).values())
        for _,_,props in samples if isinstance(props.get("moto"),dict)):
        activity=summary_of(["motorcycling"])
    summary.update(activity)
    summary.update(identity.summary())
    if ride_stem(path).endswith(RECOVERED_SUFFIX):summary["recovered"]=True
    if not detail:
        return summary
    if segments:
        markers.extend([feature("start", segments[0][0], Název="Start"),
                        feature("finish", segments[-1][-1], Název="Cíl")])
    if lean:
        markers.append(feature("max_lean", lean[1], Název="Největší náklon", Úhel_deg=lean[0]))
    labels = {"speed_gps": ("rychlost GPS", "km/h"), "speed_can": ("rychlost CAN", "km/h"),
              "elevation": ("nadmořská výška", "m")}
    for key, (value, coord) in extrema.items():
        prefix, kind = key.split("_", 1)
        label, unit = labels[kind]
        markers.append(feature(key, coord, Název=f"{prefix.title()}. {label}",
                               Hodnota=f"{value:.0f} {unit}" if unit == "km/h" else f"{value:.1f} {unit}"))
    if ride_format(path) in (".geojson", ".fit") and not any(len(row) > 6 for row in route_points):
        # Čísla vycházejí z geometrie, kterou používá editor. Vzorky mohou mít jiné pořadí.
        samples_at = defaultdict(deque)
        for row in route_points:
            samples_at[tuple(row[:2])].append(row)
        for segment, line in enumerate(segments, 1):
            for index, coord in enumerate(line, 1):
                matches = samples_at[tuple(coord)]
                if matches:
                    row = matches.popleft()
                else:
                    row = [*coord, None, None, None, None]
                    route_points.append(row)
                row.append([None, segment, index])
    # GeoJSON/FIT dostává čísla bodů až po průchodu geometrií.
    for marker,row in lap_rows:
        if len(row)>6:marker["properties"]["point_ref"]=row[6]
    charts["elevation"] = elevation
    for (prefix,key),(value,coord,time) in parameter_extrema.items():
        if key in ("can","gps","height"): continue
        info=parameter_meta[key]
        markers.append(feature(f"{prefix}_param:{key}",coord,
            Název=f"{prefix.title()}. {info['label']}",Hodnota=f"{value:.2f} {info['unit']}".strip(),
            Čas=time.isoformat() if time else None))
    # Časové řady a katalog jsou pouze v detailu, nikoli v katalogu jízd.
    tracks = [feature("track", line) for line in segments if len(line) >= 2]
    return {"summary": summary, "map_geojson": {"type": "FeatureCollection", "features": tracks + markers + embedded_events},
            "charts": charts, "route_points": route_points,
            "parameters": parameter_meta, "parameter_series": dict(parameter_series)}


class Archive:
    def __init__(self, root, db, zone):
        self.root = Path(root)
        self.db = db
        self.zone = zone
        self.links = {}
        self._edit_summaries = {}

    def connect(self):
        db = sqlite3.connect(self.db)
        db.execute("CREATE TABLE IF NOT EXISTS rides (id TEXT PRIMARY KEY, path TEXT, size INTEGER, mtime INTEGER, summary TEXT)")
        # 0.1.41 mohla indexovat plnou MAC. Odebereme pouze odvozený
        # klíč ze souhrnu, ne originální záznamy ani jejich historii.
        if db.execute("PRAGMA user_version").fetchone()[0] == 3:
            with db:
                for key, raw in db.execute("SELECT id,summary FROM rides WHERE summary LIKE '%bridge_macs%'").fetchall():
                    summary = json.loads(raw)
                    if "bridge_macs" in summary:
                        del summary["bridge_macs"]
                        db.execute("UPDATE rides SET summary=? WHERE id=?", (json.dumps(summary, allow_nan=False), key))
                db.execute("PRAGMA user_version = 4")
        return closing(db)

    def scan(self):
        """Transakčně obnoví změněné soubory. Při výpadku ponechá existující index."""
        folders = [self.root]
        for folder in self.root.iterdir():
            if folder.name.startswith(".") or folder.is_symlink() or not folder.is_dir():
                continue
            folders.append(folder)
            if not re.fullmatch(r"\d{4}", folder.name):
                folders.extend(year for year in folder.iterdir()
                               if re.fullmatch(r"\d{4}", year.name) and not year.is_symlink() and year.is_dir())
        files = {}
        for folder in folders:
            for path in sorted(folder.iterdir()):
                ext = ride_format(path)
                if path.is_symlink() or not path.is_file() or ext not in (".geojson", ".gpx", ".fit"):
                    continue
                if ride_stem(path).endswith(("gpx_online", "_online", ".live")):
                    continue
                key = (path.parent.relative_to(self.root) / ride_stem(path).removesuffix(SUFFIX).removesuffix(RECOVERED_SUFFIX)).as_posix()
                # GeoJSON zachovává plnou telemetrii. Stejný formát: novější verze,
                # při shodě komprimovaná. Nekomprimovaná a GZIP kopie nejsou dvě jízdy.
                def rank(p):
                    return (not ride_stem(p).endswith(RECOVERED_SUFFIX),ride_format(p)==".geojson",p.stat().st_mtime_ns,p.suffix.lower()==".gz")
                if ext==".fit": key += ".fit"
                if key not in files or rank(path)>rank(files[key]):
                    files[key]=path
        errors = 0
        changed = False
        with self.connect() as db, db:
            old = {row[0]: row[1:] for row in db.execute("SELECT id,path,size,mtime FROM rides")}
            recalculate = db.execute("PRAGMA user_version").fetchone()[0] < 6
            for key, path in files.items():
                stat = path.stat()
                fingerprint = (path.relative_to(self.root).as_posix(), stat.st_size, stat.st_mtime_ns)
                if not recalculate and old.get(key) == fingerprint:
                    continue
                try:
                    summary = read_ride(path, self.zone)
                except (ValueError, TypeError, KeyError, AttributeError, ElementTree.ParseError, OSError, EOFError):
                    errors += 1
                    continue
                changed = True
                db.execute("INSERT OR REPLACE INTO rides VALUES (?,?,?,?,?)",
                           (key, *fingerprint, json.dumps(summary, allow_nan=False)))
            if files and not errors and recalculate:
                db.execute("PRAGMA user_version = 6")
            # Odstranění položek řeší jen úspěšně načtený neprázdný archiv.
            if files:
                changed = changed or bool(old.keys()-files.keys())
                db.executemany("DELETE FROM rides WHERE id = ?", [(key,) for key in old.keys()-files.keys()])
        if changed:
            self._edit_summaries.clear()
        return self.list(), errors

    @staticmethod
    def category(key):
        parts = key.split("/")
        if len(parts) == 1 or re.fullmatch(r"\d{4}", parts[0]):
            return ""
        return parts[0]

    def list(self):
        with self.connect() as db:
            rides = []
            for key, raw in db.execute("SELECT id,summary FROM rides"):
                summary=json.loads(raw)
                rides.append({"id":key, **summary,"categories":categories(self.category(key),summary)})
        original={r["id"]:r for r in rides}
        edits = self.read_edits()
        hidden = set()
        for edit in edits.values():
            outputs = edit["outputs"]
            sources = {part["ride"] for output in outputs for part in output["parts"]}
            if not sources <= {ride["id"] for ride in rides}:
                continue
            hidden.update(sources)
            rides.extend({"id": output["id"], "name": output["name"], "edit_id": edit["id"],
                          "categories": sorted({cat for part in output["parts"] for cat in original[part["ride"]]["categories"]}),
                          "is_remainder": output.get("is_remainder", output["name"].endswith(" – zbývající úseky")),
                          **self.edit_summary(output),
                          **{k: sorted({v for part in output["parts"] for v in original[part["ride"]].get(k,[])})
                             for k in ("activity_types","activity_sports","activity_sub_sports")}} for output in outputs)
        rides = [ride for ride in rides if ride["id"] not in hidden]
        for ride in rides:
            ride.pop("bridge_macs", None)
        valid_ids={r["id"] for r in rides}
        effective={k:spec for k,spec in self.links.items() if k in valid_ids}
        for ride in rides:
            if ride.get("edit_id") and ride["id"] not in effective:
                output=next(o for o in edits[ride["edit_id"]]["outputs"] if o["id"]==ride["id"])
                spec=self.inherited_link(output,ride,original)
                if spec:
                    effective[ride["id"]]=spec
                    ride["inherited_links"]=spec
        parents=defaultdict(list)
        for k,spec in effective.items():
            for x in spec["sources"]:
                if x["id"] in valid_ids:parents[x["id"]].append(k)
        for ride in rides:
            parent=parents.get(ride["id"])
            if parent:ride["linked_to"]=parent[0];ride["linked_parents"]=parent
        return sorted(rides, key=lambda ride: (timestamp(ride["start_at"]).timestamp()
                      if ride["start_at"] else float("-inf"), ride["id"]), reverse=True)

    def inherited_link(self, output, summary, catalog):
        """Dědění pouze pro výřez jednoho originálu, s časovým překryvem.
        Výběr i korekce času zůstávají v původním pravidle; Undo je bez migrace."""
        from .record_links import seconds
        origins={p["ride"] for p in output["parts"]}
        if len(origins)!=1:return None
        parent=next(iter(origins))
        spec=self.links.get(parent)
        if not spec:return None
        a=seconds(summary.get("start_at"));length=summary.get("duration_s")
        if a is None or not length:return None
        rows=[]
        for row in spec["sources"]:
            src=catalog.get(row["id"])
            if not src or row["id"]==parent:continue
            b=seconds(src.get("start_at"));span=src.get("duration_s")
            if b is not None and span and b+row["offset"]<=a+length and b+row["offset"]+span>=a:
                rows.append(dict(row))
        if not rows:return None
        allowed={"auto","main",*(r["id"] for r in rows)}
        return {"sources":rows,"position":spec.get("position","auto") if spec.get("position","auto") in allowed else "auto",
                "parameters":{k:v if v in allowed else "auto" for k,v in spec.get("parameters",{}).items()},
                "inherited_from":parent}

    def ride_path(self, key):
        with self.connect() as db:
            row = db.execute("SELECT path FROM rides WHERE id = ?", (key,)).fetchone()
        if row is None:
            raise ValueError("Jízda nebyla nalezena.")
        path = (self.root / row[0]).resolve(strict=True)
        if not path.is_relative_to(self.root.resolve()):
            raise ValueError("Soubor je mimo archiv.")
        return path

    def detail(self,key):
        from .record_links import combine
        main=self.raw_detail(key)
        spec=self.links.get(key)
        if key.startswith("edit-") and spec is None:
            ride=next((r for r in self.list() if r["id"]==key),{})
            spec=ride.get("inherited_links")
            if spec:main["inherited_links"]=spec
        if spec:
            others=[]
            for source in spec["sources"]:
                try:others.append((source,self.raw_detail(source["id"])))
                except (ValueError,OSError,EOFError,KeyError):continue
            return combine(main,others,spec)
        return main

    def raw_detail(self, key):
        detail=self.source_detail(key)
        notes=self.read_notes()
        indexed=defaultdict(list)
        for source,items in notes.items():
            for n in items:indexed[(source,n["segment"],n["point"])].append(n)
        found=[]
        # Staré vložené LAP bez identity lze spárovat pouze při přesné a jediné
        # shodě času i souřadnic. Není dovoleno hádat podle polohy či pořadí.
        lap_markers=[m for m in detail["map_geojson"]["features"] if m["properties"]["kind"]=="lap"]
        for marker in lap_markers:
            props=marker["properties"]
            ref=props.get("point_ref")
            if not ref:
                matches=[r for r in detail["route_points"] if len(r)>6 and r[:2]==marker["geometry"]["coordinates"] and r[2] and timestamp(r[2])==timestamp(props.get("Čas"))]
                if len(matches)==1:ref=matches[0][6]
            if ref:
                props["point_ref"]=[ref[0] or key,*ref[1:]]
                props["lap_time"]=props.get("Čas")
        for row in detail["route_points"]:
            if len(row)<7:continue
            source,segment,index=row[6]
            source=source or key
            for note in indexed.get((source,segment,index),[]):
                if note["segment"]==segment and note["point"]==index and note["coord"]==row[:2] and note["time"]==row[2]:
                    found.append({**note,"source":source})
                    detail["map_geojson"]["features"].append(feature("note",row[:2],Název=note["label"],Hodnota=note["label"],Poznámka=note["text"],Čas=row[2],point_ref=[source,segment,index],note_id=note["id"],lap_time=note.get("lap_time")))
        detail["ride_notes"]=found
        return detail

    def read_notes(self):
        try:
            data=json.loads((self.root/"wondershift-notes.json").read_text(encoding="utf-8"))
        except FileNotFoundError:return {}
        if data.get("version")!=1 or not isinstance(data.get("notes"),dict):raise ValueError("Invalid notes")
        return data["notes"]

    def save_note(self,key,segment,point_index,label,text="",note_id="",edit=False,point_source="",lap_time=""):
        """Poznámka je doplněk View, nikdy zápis do FIT/GPX/GeoJSON."""
        detail=self.source_detail(key);notes=self.read_notes()
        label=label.strip();text=text.strip()
        if (edit or not note_id) and (not label or len(label)>16 or len(text)>300):raise ValueError("Invalid note text")
        if note_id:
            # Smazat lze jen poznámku patřící do skutečně zobrazené jízdy.
            current=next((n for n in self.detail(key)["ride_notes"] if n["id"]==note_id),None)
            if current is None:raise ValueError("Unknown note")
            if edit:
                # Aktualizace jen textu; identita, souřadnice, čas a vazba LAP zůstanou.
                for n in notes[current["source"]]:
                    if n["id"]==note_id:n.update(label=label,text=text)
            else:
                notes[current["source"]]=[n for n in notes[current["source"]] if n["id"]!=note_id]
        else:
            # Zdrojový bod LAP musí být viditelný v dané jízdě (i časově propojené).
            # Klient nemůže libovolným ID zapisovat do jiného záznamu.
            if point_source or lap_time:
                ref=[point_source,segment,point_index]
                laps=[m for m in self.detail(key)["map_geojson"]["features"] if m["properties"].get("kind")=="lap" and m["properties"].get("point_ref")==ref and m["properties"].get("lap_time")==lap_time]
                if len(laps)!=1:raise ValueError("Unknown or ambiguous LAP")
                detail=self.source_detail(point_source)
            matches=[r for r in detail["route_points"] if len(r)>6 and r[6][1:]==[segment,point_index] and (not point_source or (r[6][0] or point_source)==point_source)]
            if len(matches)!=1:raise ValueError("Unknown or ambiguous route point")
            row=matches[0];source=row[6][0] or point_source or key
            if lap_time and any(n.get("lap_time")==lap_time and n["segment"]==segment and n["point"]==point_index for n in notes.get(source,[])):
                raise ValueError("LAP already has a note")
            notes.setdefault(source,[]).append({"id":uuid4().hex,"segment":segment,"point":point_index,
                "coord":row[:2],"time":row[2],"label":label,"text":text,**({"lap_time":lap_time} if lap_time else {})})
        temp=None
        try:
            with NamedTemporaryFile(mode="w",encoding="utf-8",dir=self.root,prefix=".wondershift-notes-",delete=False) as target:
                temp=Path(target.name);json.dump({"version":1,"notes":notes},target,ensure_ascii=False,allow_nan=False)
                target.flush();os.fsync(target.fileno())
            temp.replace(self.root/"wondershift-notes.json")
        finally:
            if temp is not None:temp.unlink(missing_ok=True)

    def source_detail(self, key):
        if key.startswith("edit-"):
            for edit in self.read_edits().values():
                for output in edit["outputs"]:
                    if output["id"] == key:
                        detail = self.compose(output["parts"])
                        detail.update(edit_id=edit["id"], name=output["name"])
                        return detail
            raise ValueError("Upravená jízda nebyla nalezena.")
        return read_ride(self.ride_path(key), self.zone, detail=True)

    def read_edits(self):
        path = self.root / "wondershift-edits.json"
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except FileNotFoundError:
            return {}
        if data.get("version") != 1 or not isinstance(data.get("edits"), dict):
            raise ValueError("Neznámý formát úprav jízd.")
        return data["edits"]

    def write_edits(self, edits):
        """Atomická výměna souboru ve stejné složce. Zdrojové trasy se neotevírají pro zápis."""
        temporary = None
        try:
            with NamedTemporaryFile(mode="w", encoding="utf-8", dir=self.root,
                                    prefix=".wondershift-edits-", delete=False) as target:
                temporary = Path(target.name)
                json.dump({"version": 1, "edits": edits}, target, ensure_ascii=False, indent=2, allow_nan=False)
                target.flush()
                os.fsync(target.fileno())
            temporary.replace(self.root / "wondershift-edits.json")
        finally:
            if temporary is not None:
                temporary.unlink(missing_ok=True)

    def editor_tracks(self, key):
        return read_ride(self.ride_path(key), self.zone, geometry_only=True)

    def edit_summary(self, output):
        """Starší úpravy měly neúplný souhrn. Přepočet je pouze odvozený,
        jednou na scan; původní JSON úprav není potřeba měnit."""
        if output.get("summary_version") == 2:
            return output["summary"]
        key = output["id"]
        if key not in self._edit_summaries:
            try:
                self._edit_summaries[key] = self.compose(output["parts"])["summary"]
            except (OSError, EOFError, ValueError, TypeError, KeyError, AttributeError, ElementTree.ParseError):
                return output["summary"]
        return self._edit_summaries[key]

    def compose(self, parts):
        """Zachová kompletní vzorky v rozsahu vybraných bodů a časů.
        Opakované souřadnice se párují postupně, nikoli na první výskyt."""
        features = []
        sources = {}
        sports=set();sub_sports=set()
        identities=defaultdict(set)
        for part in parts:
            key, segment, start, end = (part[k] for k in ("ride", "segment", "start", "end"))
            if key not in sources:
                lines, raw, identity, activity = read_ride(
                    self.ride_path(key), self.zone, detail=True, editor_data=True)
                ordered = sorted(raw, key=lambda row: row[0].timestamp() if row[0] else float("inf"))
                queues = defaultdict(deque)
                direct = {}
                for n, (at, coord, props) in enumerate(ordered):
                    if coord and not props.get("_telemetry_only"):
                        if props.get("_editor_point"):
                            direct[tuple(props["_editor_point"][1:])] = n
                        else:
                            queues[tuple(coord)].append(n)
                indices = []
                for seg, line in enumerate(lines, 1):
                    matches=[]
                    for idx, coord in enumerate(line, 1):
                        queue=queues[tuple(coord)]
                        matches.append(direct.get((seg,idx)) if direct else (queue.popleft() if queue else None))
                    indices.append(matches)
                sources[key] = (lines, ordered, indices, identity, activity,
                                {idx for line in indices for idx in line if idx is not None})
            lines, samples, indices, identity, activity, assigned = sources[key]
            if not 0 <= segment < len(lines) or not 0 <= start < end < len(lines[segment]):
                raise ValueError("Neplatný rozsah bodů trasy.")
            sports.update(activity.get("activity_sports",[]))
            sub_sports.update(activity.get("activity_sub_sports",[]))
            for field, values in identity.items():
                if len(values)==1: identities[field].update(values)
            line = lines[segment][start:end + 1]
            features.append(feature("track", line, edit_segment=True))
            chosen = indices[segment][start:end + 1]
            times = [samples[idx][0] for idx in chosen if idx is not None and samples[idx][0] is not None]
            for index, ((lon,lat),idx) in enumerate(zip(line, chosen), start=start):
                at, _, props = samples[idx] if idx is not None else (None,None,{})
                height=props.get("_route_height")
                coords=[lon,lat] if height is None else [lon,lat,height]
                copied={**props, "kind":"sample", "time":at.isoformat() if at else None,
                        "_editor_point":[key,segment+1,index+1]}
                copied.pop("_telemetry_only",None)
                features.append({"type":"Feature","geometry":{"type":"Point","coordinates":coords},"properties":copied})
            # Časované vzorky bez samostatného bodu GPS (např. CAN při výpadku).
            # Zachováváme jen rozsah dané části. Neodhadujeme jejich polohu.
            if times:
                low,high=min(times),max(times)
                for idx,(at,coord,props) in enumerate(samples):
                    if idx in assigned or at is None or not low<=at<=high:continue
                    geom={"type":"Point","coordinates":coord} if coord else None
                    copied={**props,"kind":"sample","time":at.isoformat(),"_telemetry_only":True}
                    copied.pop("_editor_point",None)
                    features.append({"type":"Feature","geometry":geom,"properties":copied})
        result=read_ride(Path("uprava.geojson"), self.zone, detail=True,
                        data={"type":"FeatureCollection","properties":summary_of(sports,sub_sports),"features":features})
        # Identita je často zapsaná pouze jednou na začátku originálu.
        for field, values in identities.items():
            if field not in result["summary"] and values:
                result["summary"][field]=sorted(values)
        return result

    def save_edit(self, name, parts, split=False):
        if not parts or not name.strip():
            raise ValueError("Zadej název a alespoň jeden úsek.")
        edits = self.read_edits()
        sources = {part["ride"] for part in parts}
        used = {part["ride"] for edit in edits.values() for output in edit["outputs"] for part in output["parts"]}
        if sources & used:
            raise ValueError("Zdrojová jízda už je součástí jiné úpravy. Nejdřív ji vrať.")
        if split and (len(sources) != 1 or len(parts) != 1):
            raise ValueError("Při rozdělení vyber jeden úsek jedné jízdy.")
        outputs = [(name.strip(), parts)]
        for key in sorted(sources):
            rest = []
            for segment, line in enumerate(self.editor_tracks(key)):
                selected = sorted((p for p in parts if p["ride"] == key and p["segment"] == segment),
                                  key=lambda p: p["start"])
                cursor = 0
                for part in selected:
                    if part["start"] < cursor:
                        raise ValueError("Vybrané úseky se překrývají.")
                    if part["start"] > cursor:
                        rest.append({"ride": key, "segment": segment, "start": cursor, "end": part["start"]})
                    cursor = part["end"]
                if cursor < len(line) - 1:
                    rest.append({"ride": key, "segment": segment, "start": cursor, "end": len(line) - 1})
            if rest:
                if split:
                    before = [item for item in rest if (item["segment"], item["end"]) <= (parts[0]["segment"], parts[0]["start"])]
                    after = [item for item in rest if item not in before]
                    outputs = [(f"{name.strip()} – 1", before + parts),
                               (f"{name.strip()} – 2", after)] if after else []
                    if not outputs:
                        raise ValueError("Zvol bod před koncem jízdy.")
                else:
                    outputs.append((f"{key.split('/')[-1]} – zbývající úseky", rest))
        edit_id = uuid4().hex
        edits[edit_id] = {"id": edit_id, "outputs": [
            {"id": f"edit-{edit_id}-{i}", "name": label, "parts": section,
             "is_remainder": not split and i > 0, "summary_version": 2, "summary": self.compose(section)["summary"]}
            for i, (label, section) in enumerate(outputs)
        ]}
        self.write_edits(edits)
        return edit_id

    def undo_edit(self, edit_id):
        edits = self.read_edits()
        if edit_id not in edits:
            raise ValueError("Úprava už neexistuje.")
        del edits[edit_id]
        self.write_edits(edits)

    def routes(self, keys):
        """Vrátí pouze zjednodušené souřadnice jízd pro mapu knihy."""
        routes = {}
        keys = dict.fromkeys(keys)
        budget = max(8, min(200, 12000 // max(1, len(keys))))
        for key in keys:
            try:
                if key.startswith("edit-") or key in self.links:
                    routes[key] = [item["geometry"]["coordinates"] for item in self.detail(key)["map_geojson"]["features"]
                                   if item["properties"]["kind"] == "track"]
                    continue
                path = self.ride_path(key)
                stat = path.stat()
                routes[key] = overview_tracks(path, stat.st_size, stat.st_mtime_ns, budget)
            except (OSError, EOFError, ValueError, TypeError, KeyError, AttributeError, ElementTree.ParseError):
                continue
        return routes


@lru_cache(maxsize=512)
def overview_tracks(path, size, mtime, budget):
    """Velikost a čas změny souboru tvoří klíč mezipaměti."""
    lines = read_ride(path, None, geometry_only=True)
    tracks = []
    total = sum(map(len, lines))
    for line in lines:
        limit = max(6, budget * len(line) // max(1, total))
        if len(line) > limit:
            indices = {round(i * (len(line) - 1) / (limit - 5))
                       for i in range(limit - 4)}
            for axis in (0, 1):
                indices.add(min(range(len(line)), key=lambda i: line[i][axis]))
                indices.add(max(range(len(line)), key=lambda i: line[i][axis]))
            line = [line[i] for i in sorted(indices)]
        tracks.append(line)
    return tracks
