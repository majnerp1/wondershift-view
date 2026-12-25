"""Logické kategorie bez závislosti na umístění souborů.

Standardní názvy FIT sport (Garmin FIT Profile) a explicitní GPX trk/type.
Generický, neznámý a nevyplněný typ nepovažujeme za konkrétní sport.
"""
import re

# Přehledné české kategorie jsou stabilní hodnoty filtru; originální sport
# a případný sub_sport zůstávají samostatně v metadatech.
GROUPS = {
    "Moto": ("motorcycling", "motorcycle", "motorbike", "motocross", "moto", "motocykl"),
    "Kolo": ("cycling", "bike", "biking", "mountain_biking", "road_biking", "e_biking", "e_bike", "gravel_cycling", "cyclocross", "kolo", "cyklistika"),
    "Pěší": ("walking", "hiking", "mountaineering", "trekking", "hike", "walk", "pesi", "pěší", "chůze"),
    "Běh": ("running", "run", "trail_running", "ultra_running", "běh", "beh"),
    "Běžky": ("cross_country_skiing", "cross_country_ski", "nordic_skiing", "běžky", "bezky"),
    "Lyže": ("alpine_skiing", "skiing", "backcountry_skiing", "ski_mountaineering", "snowboarding", "snowshoeing", "lyže", "lyze"),
    "Plavání": ("swimming", "swim"),
    "Voda": ("rowing", "kayaking", "canoeing", "stand_up_paddleboarding", "sailing", "surfing", "paddling", "water_skiing", "windsurfing", "kitesurfing"),
    "Fitness": ("fitness_equipment", "training", "strength_training", "cardio_training", "elliptical", "yoga", "pilates"),
    "Multisport": ("multisport", "multi_sport", "triathlon"),
    "Auto": ("driving", "automobile", "auto"),
    "Golf": ("golf",), "Tenis": ("tennis",), "Fotbal": ("soccer", "football"),
    "Basketbal": ("basketball",), "Lezení": ("rock_climbing","climbing"),
    "Brusle": ("inline_skating","skating","ice_skating"),
    "Jízda na koni": ("horseback_riding","horse_riding","equestrian"),
}
LOOKUP = {name: group for group, names in GROUPS.items() for name in (*names,group.lower().replace(" ","_"))}
# Číselné FIT hodnoty, pokud je dekodér vrátí místo enum názvu.
FIT_NUM = {0:"generic", 1:"running", 2:"cycling", 3:"transition", 4:"fitness_equipment", 5:"swimming", 10:"training", 11:"walking", 12:"cross_country_skiing"}
IGNORED = {"", "generic", "all", "invalid", "unknown", "transition", "other"}

def normalize(value):
    if type(value) is int:
        return FIT_NUM.get(value, "")
    if not isinstance(value, str):return ""
    return re.sub(r"[ -]+", "_", value.strip().lower())

def category(value):
    token=normalize(value)
    if token in IGNORED or token.startswith("unknown_") or token.isdecimal():return ""
    return LOOKUP.get(token, "")

def summary_of(sports, sub_sports=()):
    if not isinstance(sports,(list,tuple,set)):sports=[]
    if not isinstance(sub_sports,(list,tuple,set)):sub_sports=[]
    raw = sorted({normalize(v) for v in sports if normalize(v) not in IGNORED})
    subs = sorted({normalize(v) for v in sub_sports if isinstance(v,str) and normalize(v) not in IGNORED})
    types = sorted({category(v) or v.replace("_"," ").capitalize()
                    for v in raw if re.fullmatch(r"[a-zA-ZÀ-ž][a-zA-ZÀ-ž_0-9]{0,79}",v)
                    and not v.startswith("unknown_")})
    if not types:
        types=sorted({c for v in subs if (c:=category(v))})
    # Originální typy jsou dostupné bez odhadování podle trasy nebo rychlosti.
    return {k:v for k,v in (("activity_types",types),("activity_sports",raw),("activity_sub_sports",subs)) if v}

def categories(folder, summary):
    result=list(summary.get("activity_types") or [])
    if folder:
        # Složka zůstává samostatný uživatelský štítek. Pokud už stejný
        # typ existuje (např. moto/Moto), nevytváříme dvojí kategorii.
        if not any(folder.casefold()==c.casefold() for c in result):result.append(folder)
    return sorted(result) or [""]
