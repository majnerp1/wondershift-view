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
        if kind not in ("xyz","wmts","wms","google","google2d") or not name or len(name)>100 or name.casefold() in names:raise ValueError("Invalid map name/type")
        names.add(name.casefold())
        if kind not in ("google","google2d"):
            u=urlparse(url)
            if u.scheme not in ("https","http") or not u.hostname or u.username or u.password or len(url)>4000:raise ValueError("Invalid map URL")
            if kind=="wms" and not r.get("layers"):raise ValueError("Missing WMS layer")
            if kind!="wms":
                for token,alt in (("{z}","{TileMatrix}"),("{x}","{TileCol}"),("{y}","{TileRow}")):
                    if token not in url and alt not in url:raise ValueError("Missing tile coordinates")
        attribution=str(r.get("attribution","")).strip()
        if kind not in ("google","google2d") and not attribution:raise ValueError("Missing attribution")
        # Speciální Google 3D a 2D nepodporují export; běžné vlastní zdroje řídí
        # explicitní potvrzení licence. Není to ověření práv ani obcházení CORS.
        forbidden=kind in ("google","google2d")
        # Google 2D má pevný oficiální endpoint, podporované typy a vlastní klíč.
        mode=r.get("google_mode","roadmap")
        if kind=="google2d":
            if mode not in ("roadmap","terrain","satellite") or not str(r.get("api_key","")).strip():
                raise ValueError("Invalid Google 2D settings")
            url="";attribution="Google Maps"
        zoom=r.get("maxNativeZoom")
        if zoom not in (None,"") and not forbidden:
            if isinstance(zoom,bool) or not re.fullmatch(r"[0-9]+",str(zoom)) or not 1<=int(zoom)<=30:
                raise ValueError("Invalid native zoom")
            zoom=int(zoom)
        else:zoom=None
        result.append({"name":name,"type":kind,"url":url,"layers":str(r.get("layers",""))[:300],"attribution":attribution[:500],"infourl":str(r.get("infourl",""))[:1000],"api_key":str(r.get("api_key",""))[:1000],"enabled":r.get("enabled") is not False,"use_to_export":r.get("use_to_export") is True and not forbidden,**({"maxNativeZoom":zoom} if zoom is not None else {}),**({"google_mode":mode} if kind=="google2d" else {})})
    return result
