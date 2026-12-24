"""Centrální mapové zdroje, soukromé klíče pouze přes autentizovaný WS."""
from urllib.parse import urlparse
import re

def validate_maps(rows):
    if not isinstance(rows,list) or len(rows)>100:raise ValueError("Invalid map list")
    result=[];names=set()
    for r in rows:
        kind=r.get("type","xyz")
        name=str(r.get("name","")).strip()
        url=str(r.get("url","")).strip()
        if kind not in ("xyz","wmts","wms","google") or not name or len(name)>100 or name.casefold() in names:raise ValueError("Invalid map name/type")
        names.add(name.casefold())
        if kind!="google":
            u=urlparse(url)
            if u.scheme not in ("https","http") or not u.hostname or u.username or u.password or len(url)>4000:raise ValueError("Invalid map URL")
            if kind=="wms" and not r.get("layers"):raise ValueError("Missing WMS layer")
            if kind!="wms":
                for token,alt in (("{z}","{TileMatrix}"),("{x}","{TileCol}"),("{y}","{TileRow}")):
                    if token not in url and alt not in url:raise ValueError("Missing tile coordinates")
        attribution=str(r.get("attribution","")).strip()
        if kind!="google" and not attribution:raise ValueError("Missing attribution")
        forbidden=kind=="google" or bool(re.search(r"(^|\.)(googleapis\.com|google\.com|mapy\.cz|mapy\.com)$",urlparse(url).hostname or "",re.I))
        result.append({"name":name,"type":kind,"url":url,"layers":str(r.get("layers",""))[:300],"attribution":attribution[:500],"infourl":str(r.get("infourl",""))[:1000],"api_key":str(r.get("api_key",""))[:1000],"enabled":r.get("enabled") is not False,"use_to_export":bool(r.get("use_to_export")) and not forbidden})
    return result
