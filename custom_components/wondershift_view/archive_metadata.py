"""Přenosná metadata NAS; originály jízd a pravidla párování se nemění."""
import json
import math
import os
import tempfile
from pathlib import Path

from .vehicle_profiles import validate

def empty(kind):
    """Prázdný archiv nepotřebuje zápis, dokud uživatel nepřidá metadata."""
    return {} if kind == "links" else {"profiles": [], "overrides": {}}

def checked(kind, data):
    """Ověří integritu bez závislosti na indexu (i neaktivní vazby zachová)."""
    if not isinstance(data, dict):
        raise ValueError("Invalid archive metadata")
    if kind == "vehicles":
        if not {"profiles", "overrides"} <= data.keys():
            raise ValueError("Invalid archive profiles")
        validate(data)
    else:
        for key, spec in data.items():
            if not isinstance(key, str) or not isinstance(spec, dict) or not isinstance(spec.get("sources"), list):
                raise ValueError("Invalid archive links")
            ids = []
            for row in spec["sources"]:
                if not isinstance(row, dict) or not isinstance(row.get("id"), str):
                    raise ValueError("Invalid archive link source")
                offset = row.get("offset")
                if not isinstance(offset, (int, float)) or not math.isfinite(offset) or abs(offset) > 86400:
                    raise ValueError("Invalid archive link offset")
                ids.append(row["id"])
            allowed = ["auto", "main", *ids]
            choices = spec.get("parameters", {})
            if spec.get("position", "auto") not in allowed or not isinstance(choices, dict) or any(k not in ("gps", "height", "speed_auto") or v not in allowed for k,v in choices.items()):
                raise ValueError("Invalid archive link choices")
    return data

def path_for(root, kind):
    """Pevné interní názvy; nečteme uživatelské cesty ani symlinky."""
    root = Path(root)
    if not root.is_dir():
        raise OSError("Ride archive unavailable")
    path = root / ("wondershift-" + kind + ".json")
    if path.is_symlink():
        raise OSError("Archive metadata must not be a symlink")
    return path

def read_archive_metadata(root, kind):
    """Neznámá verze nebo poškozený JSON je chyba, nikoli prázdný archiv."""
    with path_for(root, kind).open(encoding="utf-8") as handle:
        payload = json.load(handle)
    if not isinstance(payload, dict) or payload.get("version") != 1 or "data" not in payload:
        raise ValueError("Unsupported archive metadata format")
    return checked(kind, payload["data"])

def write_archive_metadata(root, kind, data, initialize=False):
    """Zápis mimo HA event loop; dočasný soubor na stejném NAS, fsync a atomická výměna.
    Před výměnou kontrola obsahu; čtení po výměně potvrzuje migraci.
    Jeden aktivní zapisující HA na archiv, stejně jako u editací/poznámek.
    """
    checked(kind, data)
    path = path_for(root, kind)
    tmp = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=path.parent, prefix="."+path.name+".", delete=False) as handle:
            tmp = Path(handle.name)
            json.dump({"version": 1, "data": data}, handle, ensure_ascii=False, allow_nan=False, indent=2)
            handle.flush()
            os.fsync(handle.fileno())
        with tmp.open(encoding="utf-8") as handle:
            if json.load(handle) != {"version": 1, "data": data}:
                raise OSError("Archive metadata verification failed")
        if initialize and path.exists():
            return read_archive_metadata(root, kind)
        os.replace(tmp, path)
        result = read_archive_metadata(root, kind)
        if result != data:
            raise OSError("Archive metadata verification failed")
        return result
    finally:
        if tmp is not None:
            tmp.unlink(missing_ok=True)

def load_or_migrate(root, kind, legacy):
    """Existující přenosný soubor je autoritativní, nikdy ho nepřepíšeme starým HA."""
    path = path_for(root, kind)
    if path.exists():
        return read_archive_metadata(root, kind)
    if legacy == empty(kind):
        return legacy
    return write_archive_metadata(root, kind, legacy, initialize=True)

async def migrate_archive_metadata(root, run, settings_store, profile_store, backup_store):
    """Oba soubory nejdříve načíst/zapsat a ověřit, až potom uklidit HA.
    Při konfliktu uložíme původní hodnoty do neaktivní zálohy HA; restart je idempotentní.
    Selhání libovolného kroku ponechá původní hodnoty nebo již ověřený NAS soubor.
    """
    settings = await settings_store.async_load()
    settings = dict(settings) if settings is not None else {"maps": []}
    settings.setdefault("maps", [])
    old_profiles = await profile_store.async_load()
    legacy_links = settings.get("links", empty("links"))
    legacy_profiles = empty("vehicles") if old_profiles in (None, {}, {"migrated": True}) else old_profiles
    links = await run(load_or_migrate, root, "links", legacy_links)
    profiles = await run(load_or_migrate, root, "vehicles", legacy_profiles)
    conflicts = [(kind, old) for kind,old,new in (("links",legacy_links,links),("vehicles",legacy_profiles,profiles))
                 if old != empty(kind) and old != new]
    if conflicts:
        backup = await backup_store.async_load() or {}
        for kind, old in conflicts:
            entries = backup.setdefault(kind, [])
            if old not in entries:
                entries.append(old)
        await backup_store.async_save(backup)
    if "links" in settings:
        del settings["links"]
        await settings_store.async_save(settings)
    if old_profiles is not None and old_profiles != {"migrated": True}:
        await profile_store.async_save({"migrated": True})
    return settings, links, profiles, bool(conflicts)
