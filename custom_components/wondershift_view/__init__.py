"""Zapojení archivu do HA. Přístup na NAS a SQLite běží mimo event loop."""
import asyncio
import logging
from pathlib import Path
from zoneinfo import ZoneInfo

from homeassistant.loader import async_get_integration

from homeassistant.components import mqtt
from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.exceptions import HomeAssistantError, ConfigEntryNotReady
import voluptuous as vol

from .archive import Archive, read_ride
from .export_download import ExportDownload
from . import live_recovery
from .vehicle_profiles import validate
from .map_sources import validate_maps
from .record_links import validate_links
from .archive_metadata import migrate_archive_metadata, write_archive_metadata
from homeassistant.helpers.storage import Store

DOMAIN = "wondershift_view"
LOGGER = logging.getLogger(__name__)


async def async_setup(hass, config):
    """Zpřístupní kartu a logo z balíčku integrace po každém startu HA."""
    frontend = Path(__file__).parent / "frontend"
    await hass.http.async_register_static_paths([
        StaticPathConfig(f"/wondershift-view/{name}", str(frontend / name), False)
        for name in ("wondershift-view-card.js", "wondershift-logo.png", "route-map.js", "route-point-tooltip.js", "google-tiles.js", "ride-export.js", "wondershift-dashboard.js", "vehicle-profiles.js", "view-settings.js", "replay3d.js", "replay-scenes.js", "activity-labels.js", "extreme-markers.js", "analysis-layout.js", "marker-layout.js", "maplibre-gl.js", "maplibre-gl.css")
    ] + [
        StaticPathConfig("/wondershift-view/export-logo.png", str(frontend.parent / "brand" / "icon.png"), False),
    ])
    integration = await async_get_integration(hass, DOMAIN)
    version = integration.manifest["version"]
    add_extra_js_url(hass, f"/wondershift-view/wondershift-view-card.js?v={version}")
    add_extra_js_url(hass, f"/wondershift-view/wondershift-dashboard.js?v={version}")
    hass.http.register_view(ExportDownload(hass))
    websocket_api.async_register_command(hass, async_routes)
    websocket_api.async_register_command(hass, async_edit_ride)
    websocket_api.async_register_command(hass, async_live_recovery)
    websocket_api.async_register_command(hass, async_vehicle_profiles)
    websocket_api.async_register_command(hass, async_view_settings)
    return True


@websocket_api.websocket_command({
    vol.Required("type"): "wondershift_view/routes",
    vol.Required("ride_ids"): [str],
})
@websocket_api.async_response
async def async_routes(hass, connection, msg):
    entries = [entry for entry in hass.config_entries.async_entries(DOMAIN)
               if getattr(entry, "runtime_data", None) is not None]
    if not entries:
        connection.send_error(msg["id"], "not_loaded", "Archiv není načtený.")
        return
    archive = entries[0].runtime_data.archive
    routes = await hass.async_add_executor_job(archive.routes, msg["ride_ids"])
    connection.send_result(msg["id"], routes)


@websocket_api.websocket_command({
    vol.Required("type"): "wondershift_view/edit_ride",
    vol.Required("action"): vol.In(("tracks", "preview", "save", "split", "undo", "note", "note_delete", "note_edit")),
    vol.Optional("ride", default=""): str,
    vol.Optional("name", default=""): vol.All(str, vol.Length(max=200)),
    vol.Optional("edit_id", default=""): str,
    vol.Optional("segment", default=1): int,
    vol.Optional("point", default=1): int,
    vol.Optional("label", default=""): vol.All(str,vol.Length(max=16)),
    vol.Optional("text", default=""): vol.All(str,vol.Length(max=300)),
    vol.Optional("note_id", default=""): str,
    vol.Optional("point_source", default=""): str,
    vol.Optional("lap_time", default=""): str,
    vol.Optional("parts", default=list): vol.All(
        [{vol.Required("ride"): str, vol.Required("segment"): int,
          vol.Required("start"): int, vol.Required("end"): int}], vol.Length(max=500)),
})
@websocket_api.async_response
async def async_edit_ride(hass, connection, msg):
    entries = [entry for entry in hass.config_entries.async_entries(DOMAIN)
               if getattr(entry, "runtime_data", None) is not None]
    if not entries:
        connection.send_error(msg["id"], "not_loaded", "Archiv není načtený.")
        return
    if not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Úpravy vyžadují správce Home Assistantu.")
        return
    runtime = entries[0].runtime_data
    archive = runtime.archive
    action = msg["action"]
    execute = hass.async_add_executor_job
    async with runtime.lock:
        try:
            if action == "tracks":
                result = await execute(archive.editor_tracks, msg["ride"])
            elif action in ("note","note_delete","note_edit"):
                # Zápis i editace pod stejným admin zámkem jako ostatní úpravy archivu.
                if action!="note" and not msg["note_id"]:raise ValueError("Missing note ID")
                await execute(archive.save_note,msg["ride"],msg["segment"],msg["point"],msg["label"],msg["text"],msg["note_id"] if action!="note" else "",action=="note_edit",msg["point_source"],msg["lap_time"])
                key=runtime.selected.native_value
                if key:
                    detail=await execute(archive.detail,key)
                    runtime.selected.update(key,detail)
                result=True
            elif action == "preview":
                result = await execute(archive.compose, msg["parts"])
            else:
                if action == "undo":
                    await execute(archive.undo_edit, msg["edit_id"])
                else:
                    await execute(archive.save_edit, msg["name"], msg["parts"], action == "split")
                rides = await execute(archive.list)
                runtime.catalog.update(rides, None)
                result = True
        except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
            connection.send_error(msg["id"], "edit_failed", str(exc) if isinstance(exc, ValueError)
                                  else "Úpravu nelze načíst nebo uložit na NAS.")
            return
    connection.send_result(msg["id"], result)

@websocket_api.websocket_command({
    vol.Required("type"): "wondershift_view/live_recovery",
    vol.Required("action"): vol.In(("list","recover","cleanup")),
    vol.Optional("ride",default=""): str,
})
@websocket_api.async_response
async def async_live_recovery(hass,connection,msg):
    if not connection.user.is_admin:
        connection.send_error(msg["id"],"unauthorized","Obnova vyžaduje správce.")
        return
    entries=[entry for entry in hass.config_entries.async_entries(DOMAIN) if getattr(entry,"runtime_data",None) is not None]
    if not entries:
        connection.send_error(msg["id"],"not_loaded","Archiv není načtený.")
        return
    runtime=entries[0].runtime_data
    archive=runtime.archive
    def validate(path):return read_ride(path,archive.zone)
    def operation():
        if msg["action"]=="recover":live_recovery.recover(archive.root,msg["ride"],validate)
        elif msg["action"]=="cleanup":live_recovery.cleanup(archive.root,msg["ride"],validate)
        return live_recovery.pending(archive.root)
    try:
        async with runtime.lock:
            result=await hass.async_add_executor_job(operation)
            if msg["action"]=="recover":
                rides,errors=await hass.async_add_executor_job(archive.scan)
                runtime.catalog.update(rides,f"Přeskočené soubory: {errors}" if errors else None)
        connection.send_result(msg["id"],result)
    except (OSError,ValueError,TypeError,KeyError,EOFError) as exc:
        connection.send_error(msg["id"],"recovery_failed",str(exc) if isinstance(exc,ValueError) else "Obnova selhala; zkontroluj NAS.")




@websocket_api.websocket_command({
    vol.Required("type"): "wondershift_view/vehicle_profiles",
    vol.Required("data"): dict,
})
@websocket_api.async_response
async def async_vehicle_profiles(hass, connection, msg):
    if not connection.user.is_admin:
        connection.send_error(msg["id"],"unauthorized","Admin required")
        return
    entries=[entry for entry in hass.config_entries.async_entries(DOMAIN) if getattr(entry,"runtime_data",None) is not None]
    if not entries:
        connection.send_error(msg["id"],"not_loaded","Archive not loaded")
        return
    runtime=entries[0].runtime_data
    try:
        async with runtime.lock:
            data=validate(msg["data"])
            # Změnu zveřejníme až po ověřeném atomickém zápisu na NAS.
            await hass.async_add_executor_job(write_archive_metadata, runtime.archive.root, "vehicles", data)
            runtime.profiles=data
            runtime.catalog.set_profiles(data)
        connection.send_result(msg["id"],data)
    except (ValueError,TypeError,KeyError,AttributeError,OSError) as exc:
        connection.send_error(msg["id"],"invalid_profiles",str(exc))

@websocket_api.websocket_command({
    vol.Required("type"): "wondershift_view/settings",
    vol.Required("action"): vol.In(("get","maps","links")),
    vol.Optional("data"): dict,
})
@websocket_api.async_response
async def async_view_settings(hass, connection, msg):
    entries=[entry for entry in hass.config_entries.async_entries(DOMAIN) if getattr(entry,"runtime_data",None) is not None]
    if not entries:
        connection.send_error(msg["id"],"not_loaded","Archive not loaded")
        return
    runtime=entries[0].runtime_data
    action=msg["action"]
    if action!="get" and not connection.user.is_admin:
        connection.send_error(msg["id"],"unauthorized","Admin required")
        return
    try:
        async with runtime.lock:
            if action!="get":
                if action=="maps":
                    # Mapové definice zůstávají lokální konfigurací HA.
                    data=dict(runtime.settings)
                    data["maps"]=validate_maps(msg["data"]["maps"])
                    await runtime.settings_store.async_save(data)
                    runtime.settings=data
                else:
                    # Stejná validace vazeb i neaktivních záznamů jako dříve.
                    rides=await hass.async_add_executor_job(runtime.archive.list)
                    links=validate_links(msg["data"]["links"],rides,runtime.archive.links)
                    await hass.async_add_executor_job(write_archive_metadata, runtime.archive.root, "links", links)
                    runtime.archive.links=links
                    rides=await hass.async_add_executor_job(runtime.archive.list)
                    runtime.catalog.update(rides,None)
                    key=runtime.selected.native_value
                    if key:
                        detail=await hass.async_add_executor_job(runtime.archive.detail,key)
                        runtime.selected.update(key,detail)
            connection.send_result(msg["id"],{**runtime.settings,"links":runtime.archive.links})
    except (ValueError,TypeError,KeyError,AttributeError,OSError) as exc:
        connection.send_error(msg["id"],"invalid_settings",str(exc))

class ArchiveRuntime:
    def __init__(self, hass, archive):
        self.hass = hass
        self.archive = archive
        self.lock = asyncio.Lock()
        self.catalog = None
        self.selected = None

    async def refresh(self):
        async with self.lock:
            try:
                rides, errors = await self.hass.async_add_executor_job(self.archive.scan)
                status = f"Přeskočené soubory: {errors}" if errors else None
            except (OSError, ValueError) as exc:
                LOGGER.warning("Archiv WonderShift nelze obnovit: %s", exc)
                rides = await self.hass.async_add_executor_job(self.archive.list)
                status = "Archiv na NASu je nedostupný."
            self.catalog.update(rides, status)

    async def select(self, call):
        key = call.data["ride_id"]
        async with self.lock:
            try:
                detail = await self.hass.async_add_executor_job(self.archive.detail, key)
            except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
                raise HomeAssistantError("Záznam jízdy nelze načíst.") from exc
            self.selected.update(key, detail)


async def async_setup_entry(hass, entry):
    archive = Archive(entry.data["archive_path"], hass.config.path("wondershift_rides.sqlite"),
                      ZoneInfo(hass.config.time_zone))
    runtime = ArchiveRuntime(hass, archive)
    runtime.settings_store = Store(hass, 1, "wondershift_view.settings")
    # Stará úložiště slouží pouze jednorázové migraci. Při chybě HA setup zopakuje;
    # neotevřeme přitom prázdný archiv místo nedostupného nebo poškozeného.
    try:
        runtime.settings, archive.links, runtime.profiles, conflict = await migrate_archive_metadata(
            archive.root, hass.async_add_executor_job, runtime.settings_store,
            Store(hass, 1, "wondershift_view.vehicles"),
            Store(hass, 1, "wondershift_view.metadata_migration_backup"))
    except (OSError, ValueError, TypeError, KeyError, AttributeError, HomeAssistantError) as exc:
        raise ConfigEntryNotReady("WonderShift archive metadata unavailable; check NAS and migration") from None
    if conflict:
        LOGGER.warning("WonderShift: conflicting legacy metadata retained in HA migration backup; archive takes precedence")
    entry.runtime_data = runtime
    await hass.config_entries.async_forward_entry_setups(entry, ["sensor", "button"])
    hass.services.async_register(DOMAIN, "select_ride", runtime.select,
                                 schema=vol.Schema({vol.Required("ride_id"): str}))
    if hass.config_entries.async_entries("mqtt"):
        async def on_archive_message(_message):
            # Téma je pouze signál. Cesty získáváme výhradně z místního indexu NASu.
            await runtime.refresh()

        unsubscribe = await mqtt.async_subscribe(
            hass, "wondershift/+/android/archive/last_ride", on_archive_message, qos=1)
        entry.async_on_unload(unsubscribe)
    entry.async_create_background_task(hass, runtime.refresh(), "wondershift_view_scan")
    return True


async def async_unload_entry(hass, entry):
    if not await hass.config_entries.async_unload_platforms(entry, ["sensor", "button"]):
        return False
    hass.services.async_remove(DOMAIN, "select_ride")
    return True
